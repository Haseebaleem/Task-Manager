const express = require('express');
const { listCardActivities } = require('../controllers/activity.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { cardIdParamSchema } = require('../validators/card.validator');

const router = express.Router();

router.use(authenticate);
router.get('/cards/:id/activities', validate(cardIdParamSchema), listCardActivities);

module.exports = router;
