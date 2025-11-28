const express = require('express');
const bodyParser = require('body-parser');
const multer = require('multer');
const Database = require('better-sqlite3');
const { nanoid } = require('nanoid');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname,'db.sqlite');

if (!fs.existsSync(path.join(__dirname,'uploads'))) fs.mkdirSync(path.join(__dirname,'uploads'));

const upload = multer({ dest: path.join(__dirname,'uploads') });

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname,'public')));

// init db
const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL');
const schema = fs.readFileSync(path.join(__dirname,'sql','schema.sql'),'utf8');
db.exec(schema);

// helpers
function calcIMC(peso, alturaM) {
  if (!peso || !alturaM) return null;
  const imc = peso / (alturaM * alturaM);
  return Math.round(imc * 100) / 100;
}
function imcClass(imc) {
  if (imc === null) return '';
  if (imc < 18.5) return 'Abaixo do peso';
  if (imc >= 18.5 && imc < 25) return 'Peso ideal';
  if (imc >= 25 && imc < 30) return 'Sobrepeso';
  return 'Obesidade';
}

// API endpoints

// Create
app.post('/api/person', upload.single('atestado'), (req, res) => {
  try {
    const id = nanoid();
    const now = new Date().toISOString();
    const {
      nome, data_nascimento, contato1, contato2,
      emergencia1, emergencia2,
      comorbidade, nivel, observacoes, altura, peso
    } = req.body;

    const alturaNum = parseFloat(altura) || null;
    const pesoNum = parseFloat(peso) || null;
    const imc = calcIMC(pesoNum, alturaNum);
    const imc_class = imc !== null ? imcClass(imc) : '';

    const atestado_filename = req.file ? req.file.filename : null;

    const stmt = db.prepare(`INSERT INTO person (
      id,nome,data_nascimento,contato1,contato2,emergencia1,emergencia2,
      comorbidade,nivel,observacoes,altura,peso,imc,imc_classificacao,atestado_filename,last_imc_update,created_at
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    stmt.run(id,nome,data_nascimento,contato1,contato2,emergencia1,emergencia2,
      comorbidade, parseInt(nivel)||0, observacoes, alturaNum, pesoNum, imc, imc_class, atestado_filename, imc?now:null, now);
    res.json({ ok:true, id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok:false, error: err.message });
  }
});

// Read all (with optional filters: sort=alpha or byDisease, disease and level)
app.get('/api/person', (req, res) => {
  const { sort, disease, level } = req.query;
  let q = 'SELECT * FROM person';
  const where = [];
  const params = [];
  if (disease) { where.push('comorbidade = ?'); params.push(disease); }
  if (level) { where.push('nivel = ?'); params.push(parseInt(level)); }
  if (where.length) q += ' WHERE ' + where.join(' AND ');
  if (sort === 'alpha') q += ' ORDER BY nome COLLATE NOCASE ASC';
  const rows = db.prepare(q).all(...params);
  res.json(rows);
});

// Read one
app.get('/api/person/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM person WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error:'not found' });
  res.json(row);
});

// Update (edit basic fields)
app.put('/api/person/:id', upload.single('atestado'), (req, res) => {
  try {
    const id = req.params.id;
    const existing = db.prepare('SELECT * FROM person WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error:'not found' });

    const {
      nome, data_nascimento, contato1, contato2,
      emergencia1, emergencia2, comorbidade, nivel, observacoes, altura, peso
    } = req.body;

    const alturaNum = altura ? parseFloat(altura) : existing.altura;
    const pesoNum = peso ? parseFloat(peso) : existing.peso;
    const imc = calcIMC(pesoNum, alturaNum);
    const imc_class = imc !== null ? imcClass(imc) : existing.imc_classificacao;
    const now = new Date().toISOString();

    let atestado_filename = existing.atestado_filename;
    if (req.file) {
      // remove old
      if (atestado_filename) {
        const oldPath = path.join(__dirname,'uploads',atestado_filename);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      atestado_filename = req.file.filename;
    }

    db.prepare(`UPDATE person SET
      nome=?,data_nascimento=?,contato1=?,contato2=?,emergencia1=?,emergencia2=?,
      comorbidade=?,nivel=?,observacoes=?,altura=?,peso=?,imc=?,imc_classificacao=?,atestado_filename=?,last_imc_update=?
      WHERE id=?`)
      .run(
        nome||existing.nome, data_nascimento||existing.data_nascimento, contato1||existing.contato1, contato2||existing.contato2,
        emergencia1||existing.emergencia1, emergencia2||existing.emergencia2,
        comorbidade||existing.comorbidade, parseInt(nivel)||existing.nivel, observacoes||existing.observacoes,
        alturaNum, pesoNum, imc, imc_class, atestado_filename, imc?now:existing.last_imc_update, id
      );
    res.json({ ok:true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok:false, error:err.message });
  }
});

// Delete
app.delete('/api/person/:id', (req,res) => {
  const id = req.params.id;
  const existing = db.prepare('SELECT * FROM person WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error:'not found' });
  if (existing.atestado_filename) {
    const p = path.join(__dirname,'uploads',existing.atestado_filename);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  db.prepare('DELETE FROM person WHERE id = ?').run(id);
  res.json({ ok:true });
});

// Download atestado
app.get('/atestado/:filename', (req,res) => {
  const p = path.join(__dirname,'uploads',req.params.filename);
  if (fs.existsSync(p)) res.sendFile(p);
  else res.status(404).send('Arquivo não encontrado');
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
