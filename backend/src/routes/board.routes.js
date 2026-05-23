const express = require('express');
const { createBoard, listBoards, getBoard, deleteBoard } = require('../controllers/board.controller');
const { createCard } = require('../controllers/card.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { createBoardSchema, boardIdParamSchema } = require('../validators/board.validator');
const { createCardSchema } = require('../validators/card.validator');

const router = express.Router();

router.use(authenticate);

router.post('/', validate(createBoardSchema), createBoard);
router.get('/', listBoards);
router.get('/:id', validate(boardIdParamSchema), getBoard);
router.delete('/:id', validate(boardIdParamSchema), deleteBoard);
router.post('/:id/cards', validate(createCardSchema), createCard);

module.exports = router;
