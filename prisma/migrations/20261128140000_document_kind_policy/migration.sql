-- ISO 9001:2015 pkt. 5.2: policy er egen dokumentert informasjon, ikke bare prosedyre eller plan.
ALTER TABLE `Document`
  MODIFY `kind` ENUM(
    'LAW',
    'PROCEDURE',
    'CHECKLIST',
    'FORM',
    'SDS',
    'PLAN',
    'OTHER',
    'POLICY'
  ) NOT NULL;
