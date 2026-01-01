import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as GitHubStrategy } from "passport-github2";
import { User } from "../models/apps/auth/user.models.js";
import { UserLoginType, UserRolesEnum } from "../constants.js";

// Google OAuth Strategy
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_CALLBACK_URL) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL,
      },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user exists with this email
        let user = await User.findOne({ email: profile.emails[0].value });

        if (user) {
          // If user exists but logged in with different method
          if (user.loginType !== UserLoginType.GOOGLE) {
            return done(
              null,
              false,
              {
                message: `You have previously signed up with a different method. Please use ${user.loginType} to login.`,
              }
            );
          }
          return done(null, user);
        } else {
          // Create new user
          const username = profile.emails[0].value.split("@")[0];
          user = await User.create({
            username: username,
            email: profile.emails[0].value,
            loginType: UserLoginType.GOOGLE,
            isEmailVerified: true, // Google emails are verified
            role: UserRolesEnum.USER,
          });
          return done(null, user);
        }
      } catch (error) {
        return done(error, null);
      }
    }
  )
  );
}

// GitHub OAuth Strategy
if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && process.env.GITHUB_CALLBACK_URL) {
  passport.use(
    new GitHubStrategy(
      {
        clientID: process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET,
        callbackURL: process.env.GITHUB_CALLBACK_URL,
      },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user exists with this email
        let user = await User.findOne({ email: profile.emails?.[0]?.value || profile.username + "@github.com" });

        if (user) {
          // If user exists but logged in with different method
          if (user.loginType !== UserLoginType.GITHUB) {
            return done(
              null,
              false,
              {
                message: `You have previously signed up with a different method. Please use ${user.loginType} to login.`,
              }
            );
          }
          return done(null, user);
        } else {
          // Create new user
          const email = profile.emails?.[0]?.value || profile.username + "@github.com";
          user = await User.create({
            username: profile.username,
            email: email,
            loginType: UserLoginType.GITHUB,
            isEmailVerified: true, // GitHub emails are verified
            role: UserRolesEnum.USER,
          });
          return done(null, user);
        }
      } catch (error) {
        return done(error, null);
      }
    }
  )
  );
}

// Serialize user for session
passport.serializeUser((user, done) => {
  done(null, user._id);
});

// Deserialize user from session
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

