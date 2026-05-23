const { z } = require('zod');

const createCommentSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid card id'),
  }),
  body: z.object({
    text: z
      .string()
      .trim()
      .min(1, 'Comment cannot be empty')
      .max(2000, 'Comment must be at most 2000 characters'),
  }),
});

const commentIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid comment id'),
  }),
});

const cardIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid card id'),
  }),
});

module.exports = { createCommentSchema, commentIdParamSchema, cardIdParamSchema };
