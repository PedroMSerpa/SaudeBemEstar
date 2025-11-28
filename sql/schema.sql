CREATE TABLE IF NOT EXISTS person (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  data_nascimento TEXT,
  contato1 TEXT,
  contato2 TEXT,
  emergencia1 TEXT,
  emergencia2 TEXT,
  comorbidade TEXT,
  nivel INTEGER DEFAULT 0,
  observacoes TEXT,
  altura REAL,
  peso REAL,
  imc REAL,
  imc_classificacao TEXT,
  atestado_filename TEXT,
  last_imc_update TEXT,
  created_at TEXT
);
