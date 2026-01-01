import bcrypt from "bcrypt";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import mongoose, { Schema } from "mongoose";
import speakeasy from "speakeasy";
import QRCode from "qrcode";
import {
  AvailableSocialLogins,
  AvailableTwoFactorStatuses,
  AvailableUserRoles,
  TwoFactorStatusEnum,
  USER_TEMPORARY_TOKEN_EXPIRY,
  UserLoginType,
  UserRolesEnum,
} from "../../../constants.js";
import { SocialProfile } from "../../social-media/profile.models.js";

const userSchema = new Schema(
  {
    avatar: {
      type: {
        url: String,
        localPath: String,
      },
      default: {
        url: `https://via.placeholder.com/200x200.png`,
        localPath: "",
      },
    },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    role: {
      type: String,
      enum: AvailableUserRoles,
      default: UserRolesEnum.USER,
      required: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
    },
    loginType: {
      type: String,
      enum: AvailableSocialLogins,
      default: UserLoginType.EMAIL_PASSWORD,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    refreshToken: {
      type: String,
    },
    forgotPasswordToken: {
      type: String,
    },
    forgotPasswordExpiry: {
      type: Date,
    },
    emailVerificationToken: {
      type: String,
    },
    emailVerificationExpiry: {
      type: Date,
    },
    // 2FA fields
    twoFactorStatus: {
      type: String,
      enum: AvailableTwoFactorStatuses,
      default: TwoFactorStatusEnum.DISABLED,
    },
    twoFactorSecret: {
      type: String,
    },
    twoFactorBackupCodes: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);



userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.post("save", async function (user, next) {
  // ! Generally, querying data on every user save is not a good idea and not necessary when you are working on a specific application which has concrete models which are tightly coupled
  // ! However, in this application this user model is being referenced in many loosely coupled models so we need to do some initial setups before proceeding to make sure the data consistency and integrity
  const socialProfile = await SocialProfile.findOne({ owner: user._id });

  // Setup necessary social media models for the user
  if (!socialProfile) {
    await SocialProfile.create({
      owner: user._id,
    });
  }
  next();
});

userSchema.methods.isPasswordCorrect = async function (password) {
  return await bcrypt.compare(password, this.password);
};

userSchema.methods.generateAccessToken = function () {
  return jwt.sign(
    {
      _id: this._id,
      email: this.email,
      username: this.username,
      role: this.role,
    },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRY }
  );
};

userSchema.methods.generateRefreshToken = function () {
  return jwt.sign(
    {
      _id: this._id,
    },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRY }
  );
};

/**
 * @description Method responsible for generating tokens for email verification, password reset etc.
 */
userSchema.methods.generateTemporaryToken = function () {
  // This token should be client facing
  // for example: for email verification unHashedToken should go into the user's mail
  const unHashedToken = crypto.randomBytes(20).toString("hex");

  // This should stay in the DB to compare at the time of verification
  const hashedToken = crypto
    .createHash("sha256")
    .update(unHashedToken)
    .digest("hex");
  // This is the expiry time for the token (20 minutes)
  const tokenExpiry = Date.now() + USER_TEMPORARY_TOKEN_EXPIRY;

  return { unHashedToken, hashedToken, tokenExpiry };
};

/**
 * @description Generate 2FA secret and QR code
 */
userSchema.methods.generate2FASecret = async function () {
  // Generate a secret for the user
  const secret = speakeasy.generateSecret({
    name: `${process.env.APP_NAME || "App"} (${this.email})`,
    issuer: process.env.APP_NAME || "App",
  });

  // Generate backup codes
  const backupCodes = Array.from({ length: 10 }, () =>
    crypto.randomBytes(4).toString("hex").toUpperCase()
  );

  // Store the secret temporarily (will be saved when user verifies and enables 2FA)
  this.twoFactorSecret = secret.base32;
  this.twoFactorBackupCodes = backupCodes;
  this.twoFactorStatus = TwoFactorStatusEnum.PENDING;

  // Generate QR code
  const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

  return {
    secret: secret.base32,
    qrCode: qrCodeUrl,
    backupCodes,
  };
};

/**
 * @description Verify 2FA token
 */
userSchema.methods.verify2FAToken = function (token) {
  if (!this.twoFactorSecret) {
    return false;
  }

  const secret = this.twoFactorSecret;

  // Verify the token
  const verified = speakeasy.totp.verify({
    secret: secret,
    encoding: "base32",
    token: token,
    window: 2, // Allow 2 time steps (60 seconds) of tolerance
  });

  // If token is invalid, check backup codes
  if (!verified && this.twoFactorBackupCodes.length > 0) {
    const backupCodeIndex = this.twoFactorBackupCodes.indexOf(token);
    if (backupCodeIndex !== -1) {
      // Remove used backup code
      this.twoFactorBackupCodes.splice(backupCodeIndex, 1);
      return true;
    }
  }

  return verified;
};

/**
 * @description Enable 2FA after verification
 */
userSchema.methods.enable2FA = function () {
  if (!this.twoFactorSecret) {
    throw new Error("2FA secret not found. Please generate a new secret first.");
  }

  this.twoFactorStatus = TwoFactorStatusEnum.ENABLED;
  // Keep the secret for future verification
  // twoFactorSecret will remain stored for verification
};

/**
 * @description Disable 2FA
 */
userSchema.methods.disable2FA = function () {
  this.twoFactorStatus = TwoFactorStatusEnum.DISABLED;
  this.twoFactorSecret = undefined;
  this.twoFactorBackupCodes = [];
};

export const User = mongoose.model("User", userSchema);
