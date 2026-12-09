import { body, param, validationResult } from "express-validator";
import mongoose from "mongoose";
import { z } from "zod";
import { comparisonProviders } from "../ai/comparison-providers.js";

export const comparisonSchema = z.strictObject({
  providerIds: z.array(z.enum(Object.keys(comparisonProviders))).min(1).max(3)
    .refine((ids) => new Set(ids).size === ids.length, "Select each provider only once."),
  monthlyRequests: z.number().int().min(1).max(10_000_000),
  budget: z.number().min(0).max(1_000_000).multipleOf(0.01),
  currency: z.literal("USD"),
});

export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array(), success: false });
  }
  next();
};

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

export const sendMessageValidator = [
  body("message")
    .trim()
    .notEmpty()
    .withMessage("Message content is required.")
    .isLength({ max: 4000 })
    .withMessage("Message must be under 4000 characters."),

  // { nullable: true } is required here because the frontend sends
  // `chat: null` explicitly for a brand-new chat (not `undefined`) —
  // express-validator's .optional() only skips undefined by default,
  // so without this, isValidObjectId(null) runs and fails validation.
  body("chat")
    .optional({ nullable: true })
    .custom(isValidObjectId)
    .withMessage("Invalid chat id."),

  body("comparison").optional().custom((value) => {
    const result = comparisonSchema.safeParse(value);
    if (!result.success) throw new Error("Choose supported providers, 1–10,000,000 monthly requests, and an amount in USD with up to two decimal places.");
    return true;
  }),

  validate,
];

export const chatIdParamValidator = [
  param("chatId").custom(isValidObjectId).withMessage("Invalid chat id."),
  validate,
];
