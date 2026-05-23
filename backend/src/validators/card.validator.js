const { z } = require('zod');

const createCardSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid board id'),
  }),
  body: z.object({
    title: z.string().trim().min(1, 'Title is required').max(200, 'Title must be at most 200 characters'),
    description: z.string().trim().max(2000, 'Description must be at most 2000 characters').optional().nullable(),
    columnId: z.string().uuid('Invalid column id'),
  }),
});

const updateCardSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid card id'),
  }),
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional(),
      description: z.string().trim().max(2000).optional().nullable(),
      columnId: z.string().uuid().optional(),
      order: z.number().int().min(0).optional(),
      reason: z
        .string()
        .trim()
        .min(3, 'Reason must be at least 3 characters')
        .max(500, 'Reason must be at most 500 characters')
        .optional(),
    })
    .refine((v) => Object.keys(v).length > 0, { message: 'At least one field is required' }),
});

const cardIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('Invalid card id'),
  }),
});

module.exports = { createCardSchema, updateCardSchema, cardIdParamSchema };
