const {test, expect} = require('@playwright/test');
const {openApp} = require('./fixtures.cjs');

test('la práctica de 5 recorre un banco de 2000 reactivos sin repetir los ya practicados', async ({page}) => {
  await openApp(page);
  const result = await page.evaluate(async () => {
    db = blank();
    db.subjects = [{id:'bank-subject', name:'Materia del banco'}];
    db.topics = [{id:'bank-topic', subjectId:'bank-subject', name:'Tema del banco', attempts:0, correct:0}];
    db.questions = Array.from({length:2000}, (_, i) => ({
      id:'bank-'+i, topicId:'bank-topic', text:'Reactivo único '+i, options:['A','B'], correct:0
    }));
    document.getElementById('speakReplies').checked = false;
    save();
    const batches = [];
    for (let attempt = 0; attempt < 3; attempt++) {
      document.getElementById('examSubject').value = 'bank-subject';
      document.getElementById('examCount').value = '5';
      startExam();
      batches.push(examQueue.map(q => q.id));
      for (let i = 0; i < examQueue.length; i++) {
        answerExam(0);
        nextExam();
      }
      await commitCompletedExam();
    }
    return {batches, bank:db.questions.length, attempts:db.attempts.length};
  });
  expect(result.bank).toBe(2000);
  expect(result.attempts).toBe(3);
  expect(result.batches.map(batch => batch.length)).toEqual([5,5,5]);
  expect(new Set(result.batches.flat()).size).toBe(15);
  expect(result.batches.flat().some(id => Number(id.slice(5)) >= 10)).toBe(true);
});

test('el simulacro local completo mantiene la distribución y rota dentro de cada materia', async ({page}) => {
  await openApp(page);
  const result = await page.evaluate(() => {
    db = blank();
    const catalog = NOA_EXCOBA_PREPARATION.examSubjects('A');
    db.subjects = catalog.map((subject,i) => ({id:'s'+i,name:subject.value}));
    db.topics = db.subjects.map((subject,i) => ({id:'t'+i,subjectId:subject.id,name:'Tema '+i}));
    db.questions = db.topics.flatMap((topic,i) => Array.from({length:10},(_,j) => ({
      id:'q'+i+'-'+j,topicId:topic.id,text:'Pregunta '+i+'-'+j,options:['A','B'],correct:0
    })));
    document.getElementById('speakReplies').checked = false;
    startExcobaExam(45);
    const first = examQueue.map(q => q.id);
    startExcobaExam(45);
    const second = examQueue.map(q => q.id);
    return {first, second, distribution:db.topics.map(topic => examQueue.filter(q => q.topicId===topic.id).length)};
  });
  expect(result.first).toHaveLength(45);
  expect(result.second).toHaveLength(45);
  expect(new Set([...result.first, ...result.second]).size).toBe(90);
  expect(result.distribution).toEqual(Array(9).fill(5));
});

test('importa 2000 bloques Markdown desde un apunte y conserva la pregunta y clave originales', async ({page}) => {
  await openApp(page);
  const original = [
    '### BIO-5.3-C01 | Intermedia',
    '¿Qué proteína eucariota cumple una función análoga a SSB?',
    'A) RPA',
    'B) PCNA',
    'C) Pol α',
    'D) Telomerasa',
    'Respuesta: A) RPA',
    'Explicación: RPA se une a ADN de cadena simple.',
    'Origen: Nuevo'
  ].join('\n');
  const generated = Array.from({length:1999}, (_, i) =>
    `### BIO-5.3-X${i} | Intermedia\nReactivo sintético ${i}\nA) Primera\nB) Segunda\nC) Tercera\nD) Cuarta\nRespuesta: B) Segunda\nOrigen: Nuevo`);
  const invalid = original.replace('BIO-5.3-C01','BIO-ERROR').replace('Respuesta: A) RPA','Respuesta: A) PCNA');
  await page.evaluate(() => {
    db=blank();
    db.subjects=[{id:'bank-bio',name:'Biología'}];
    db.questions=[{id:'prior',text:'Pregunta previa',options:['A','B'],correct:0}];
    db.attempts=[{id:'prior-attempt',score:1,total:1,answers:[]}];
    save();
    document.getElementById('speakReplies').checked=false;
  });
  await page.locator('#nav button[data-page="notes"]').click();
  await page.locator('#fileInput').setInputFiles({
    name:'Banco.md',mimeType:'text/markdown',buffer:Buffer.from(['# Apunte', 'Texto de estudio', original, ...generated, invalid].join('\n\n'))
  });
  await expect(page.locator('#noteText')).not.toHaveValue('');
  await page.getByRole('button',{name:'Guardar',exact:true}).click();
  await page.locator('#noteQuestionSubject').selectOption('bank-bio');
  const importBank=()=>page.getByRole('button',{name:'Importar reactivos del apunte',exact:true}).click();
  await importBank();
  const status=page.locator('#noteQuestionImportStatus');
  await expect(status).toHaveText('2000 importados en Biología · 0 duplicados · 1 inválido. Revisa: BIO-ERROR.');
  const state=await page.evaluate(()=>({first:db.questions[1], count:db.questions.length, topics:db.topics, history:db.attempts,
    previous:db.questions[0], noteSubject:db.notes[0].subjectId, notes:db.notes.length}));
  expect(state.first).toMatchObject({text:'¿Qué proteína eucariota cumple una función análoga a SSB?',options:['RPA','PCNA','Pol α','Telomerasa'],
    correct:0,explain:'RPA se une a ADN de cadena simple.',source:'Biblioteca · Banco · BIO-5.3-C01'});
  expect(state.first).not.toHaveProperty('syllabusCode');
  expect(state.first).not.toHaveProperty('blueprint');
  expect(state.previous.id).toBe('prior');
  expect(state.history[0].id).toBe('prior-attempt');
  expect(state.topics).toHaveLength(1);
  expect(state.count).toBe(2001);
  expect(state.notes).toBe(1);
  expect(state.noteSubject).toBe('');
  await importBank();
  await expect(status).toContainText('0 importados en Biología · 2000 duplicados · 1 inválido');
  await page.reload();
  await page.evaluate(()=>{
    document.getElementById('examSubject').value='bank-bio';
    document.getElementById('examCount').value='5';
    startExam();
  });
  expect(await page.evaluate(()=>({count:db.questions.length,queue:examQueue.length,fromNote:examQueue.every(q=>q.source?.startsWith('Biblioteca · Banco'))})))
    .toEqual({count:2001,queue:5,fromNote:true});
});

test('un fallo de guardado conserva el banco y el apunte originales', async ({page}) => {
  await openApp(page);
  const before=await page.evaluate(() => {
    db=blank();
    db.subjects=[{id:'test',name:'Biología'}];
    db.notes=[{id:'sample',subjectId:'test',title:'Banco',text:'### BIO-001\nEnunciado.\nA) Uno\nB) Dos\nC) Tres\nD) Cuatro\nRespuesta: B) Dos'}];
    save();
    const setItem=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key===KEY)throw Error('Almacenamiento denegado');
      return setItem.call(this,key,value);
    };
    return {db,stored:localStorage.getItem(KEY)};
  });
  await page.locator('#nav button[data-page="notes"]').click();
  await page.getByRole('button',{name:'Importar reactivos del apunte',exact:true}).click();
  await expect(page.locator('#noteQuestionImportStatus')).toContainText('No se pudo guardar');
  expect(await page.evaluate(()=>({db,stored:localStorage.getItem(KEY)}))).toEqual(before);
});
