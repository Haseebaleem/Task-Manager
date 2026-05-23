const { z } = require('zod');

const createBoardSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, 'Board name is required').max(100, 'Board name must be at most 100 characters'),
  }),
});

const boardIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid board id'),
  }),
});

module.exports = { createBoardSchema, boardIdParamSchema };
