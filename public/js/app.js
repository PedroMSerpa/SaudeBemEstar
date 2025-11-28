async function load(sortAlpha=false){
  const fDisease = document.getElementById('filterDisease').value;
  const fLevel = document.getElementById('filterLevel').value;
  const q = new URLSearchParams();
  if (fDisease) q.set('disease', fDisease);
  if (fLevel) q.set('level', fLevel);
  if (sortAlpha) q.set('sort','alpha');
  const res = await fetch('/api/person?'+q.toString());
  const arr = await res.json();
  const tbody = document.querySelector('#peopleTable tbody');
  tbody.innerHTML = '';
  arr.forEach(p=>{
    const tr = document.createElement('tr');
    const colorClass = (p)=>{
      if(p.nivel==3 || p.comorbidade==='Cardiovascular') return 'status-red';
      if(p.nivel==2 || p.comorbidade==='Diabetes') return 'status-orange';
      if(p.nivel==1 || p.comorbidade==='Fisica') return 'status-yellow';
      if(p.comorbidade==='Outro') return 'status-blue';
      return 'status-green';
    };
    const badge = `<span class="badge ${colorClass(p)}">${p.comorbidade || 'Nenhuma'} - N${p.nivel}</span>`;
    const last = p.last_imc_update ? new Date(p.last_imc_update) : null;
    const needs = (!last || (Date.now()-last.getTime()) > 30*24*3600*1000) ? '<span class="needs-update">Atualizar IMC</span>' : '';
    tr.innerHTML = `<td><a href="/view.html?id=${p.id}">${p.nome}</a></td>
      <td>${badge}</td>
      <td>${p.imc || '-'} <div style="font-size:12px">${p.imc_classificacao||''}</div></td>
      <td>${p.last_imc_update||'-'} ${needs}</td>
      <td><a class="button" href="/view.html?id=${p.id}">Ver</a></td>`;
    tbody.appendChild(tr);
  });
}
document.getElementById('filterDisease').addEventListener('change',()=>load());
document.getElementById('filterLevel').addEventListener('change',()=>load());
document.getElementById('sortAlpha').addEventListener('click',()=>load(true));
load();
