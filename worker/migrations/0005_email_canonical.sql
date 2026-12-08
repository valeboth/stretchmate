-- Canonical email (lowercase, no +tag, Gmail without dots) so variants of one address cannot create several accounts.
ALTER TABLE users ADD COLUMN email_canonical TEXT;

UPDATE users SET email_canonical = (
  WITH parts AS (
    SELECT
      lower(substr(email, 1, instr(email, '@') - 1)) AS local,
      lower(substr(email, instr(email, '@') + 1)) AS domain
  ),
  untagged AS (
    SELECT CASE WHEN instr(local, '+') > 0 THEN substr(local, 1, instr(local, '+') - 1) ELSE local END AS local, domain
    FROM parts
  )
  SELECT CASE
    WHEN domain IN ('gmail.com', 'googlemail.com') THEN replace(local, '.', '') || '@gmail.com'
    ELSE local || '@' || domain
  END
  FROM untagged
);

CREATE UNIQUE INDEX idx_users_email_canonical ON users(email_canonical);
