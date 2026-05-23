const express = require('express');
const { updateCard, deleteCard } = require('../controllers/card.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { updateCardSchema, cardIdParamSchema } = require('../validators/card.validator');

const router = express.Router();

router.use(authenticate);

router.patch('/:id', validate(updateCardSchema), updateCard);
router.delete('/:id', validate(cardIdParamSchema), deleteCard);

module.exports = router;
