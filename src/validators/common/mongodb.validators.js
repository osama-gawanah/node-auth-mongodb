import { param } from "express-validator";
import mongoose from "mongoose";

/**
 * 
 * @param {string} fieldName - The name of the field in the request parameter that needs to be validated
 * @returns {import("express-validator").ValidationChain[]}
 * 
 * @description This validator checks if the provided field is a valid MongoDB ObjectId
 */
const mongoIdPathVariableValidator = (fieldName = "id") => {
  return [
    param(fieldName)
      .trim()
      .notEmpty()
      .withMessage(`${fieldName} is required`)
      .isMongoId()
      .withMessage(`Invalid ${fieldName}`),
  ];
};

/**
 * 
 * @param {string} fieldName - The name of the field in the request body that needs to be validated
 * @returns {import("express-validator").ValidationChain[]}
 * 
 * @description This validator checks if the provided field is a valid MongoDB ObjectId
 */
const mongoIdBodyValidator = (fieldName = "id") => {
  return [
    param(fieldName)
      .trim()
      .notEmpty()
      .withMessage(`${fieldName} is required`)
      .isMongoId()
      .withMessage(`Invalid ${fieldName}`),
  ];
};

export { mongoIdPathVariableValidator, mongoIdBodyValidator };

