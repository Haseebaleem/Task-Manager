const express = require('express');
const {
  listCardComments,
  createComment,
  deleteComment,
} = require('../controllers/comment.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  createCommentSchema,
  commentIdParamSchema,
  cardIdParamSchema,
} = require('../validators/comment.validator');

const router = express.Router();

router.use(authenticate);
router.get('/cards/:id/comments', validate(cardIdParamSchema), listCardComments);
router.post('/cards/:id/comments', validate(createCommentSchema), createComment);
router.delete('/comments/:id', validate(commentIdParamSchema), deleteComment);

module.exports = router;
