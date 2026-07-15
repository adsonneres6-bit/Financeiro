/*
# Add operator audit columns to variable_expenses

## Purpose
Track which operator created, updated, or deleted each variable expense (Gasto Extra),
so the audit trail includes user + date + time for every operation.

## Changes
1. Adds `created_by`, `created_by_name`, `updated_by`, `updated_by_name` columns to `variable_expenses`.
   - All nullable for backward compatibility with existing rows.
2. Adds `gasto_variavel_excluido` to the `history_event_type` enum.
3. No RLS changes — existing policies remain unchanged.

## Notes
- Existing rows will have NULL in the new columns; the frontend handles this gracefully.
- The new enum value allows delete events to be recorded in the history table.
*/

-- Add operator audit columns to variable_expenses
ALTER TABLE variable_expenses
  ADD COLUMN IF NOT EXISTS created_by uuid,
  ADD COLUMN IF NOT EXISTS created_by_name text,
  ADD COLUMN IF NOT EXISTS updated_by uuid,
  ADD COLUMN IF NOT EXISTS updated_by_name text;

-- Add 'gasto_variavel_excluido' to history_event_type enum
DO $$ BEGIN
  ALTER TYPE history_event_type ADD VALUE IF NOT EXISTS 'gasto_variavel_excluido';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
