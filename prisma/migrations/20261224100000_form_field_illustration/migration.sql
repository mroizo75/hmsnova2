-- Visningsbilder i skjema og sjekklister (IK-HMS § 5).
ALTER TABLE `FormField`
  ADD COLUMN `illustrationUrl` TEXT NULL,
  MODIFY `fieldType` ENUM(
    'TEXT',
    'TEXTAREA',
    'NUMBER',
    'DATE',
    'DATETIME',
    'PROJECT',
    'CHECKBOX',
    'RADIO',
    'SELECT',
    'FILE',
    'SIGNATURE',
    'LIKERT_SCALE',
    'SECTION_HEADER',
    'IMAGE'
  ) NOT NULL;
