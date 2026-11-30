ALTER TABLE character_item_operation_receipts DROP CONSTRAINT character_item_operation_receipts_action_check;
ALTER TABLE character_item_operation_receipts ADD CONSTRAINT character_item_operation_receipts_action_check CHECK(action IN ('open','buy_senzu','battle_bean'));
