const {test, expect} = require('@playwright/test');
const {openApp} = require('./fixtures.cjs');

const geographyBank = [
  '## 10. Banco de 32 reactivos ORIGINALES para NOA',
  '**Regla:** mostrar al alumno solo la pregunta y alternativas. Evaluar con la clave y explicación de la sección siguiente.',
  '**01 [1, GEO13_TIEMPO_CLIMA]** ¿Cuál enunciado expresa un clima y no el tiempo atmosférico de un día? A) Hoy llueve. B) Una tormenta empieza en 10 minutos. C) La región presenta lluvias veraniegas y estación seca durante décadas. D) Mañana hará frío.',
  '**02 [1, GEO13_DEF]** ¿Cuál es un factor **abiótico**? A) Jaguar. B) Humedad del suelo. C) Hongo. D) Mezquite.'
].join('\n\n');

test('importa variantes de Geografía con claves en tabla, viñetas y enunciado', async ({page}) => {
  await openApp(page);
  const markdown=[
    '## 11. Autoevaluación original tipo admisión',
    '**P1.** ¿Qué indica el clima?  ',
    'A) Un minuto · B) Un patrón prolongado · C) Una hora · D) Un día',
    '### Clave razonada', '- **P1 B.** Describe muchos años.',
    '## 8. Banco de reactivos originales',
    '1. ¿Qué es un mapa? **A)** Una representación **B)** Un planeta **C)** Una roca **D)** Un río.',
    '### Clave razonada', '| 1 | A | Representa el espacio. |',
    '## 6. Banco original de reactivos',
    '**G11-01 | mapas | concepto.** ¿Qué guía los símbolos? A) Leyenda; B) Latitud; C) Marea; D) Estación. **Clave:** A. **Explicación:** La leyenda identifica la simbología.',
    '## 7. Ejercicios de respuesta libre',
    '**E01 — Escala.** Calcula la distancia en kilómetros.',
    '### Respuestas comentadas', '| E01 | 7 km | Cálculo de escala. |'
  ].join('\n');
  const result=await page.evaluate(text=>parseMarkdownQuestionBank(text),markdown);
  expect(result.parsed).toHaveLength(3);
  expect(result.parsed.map(question=>question.correct)).toEqual([1,0,0]);
  expect(result.parsed.map(question=>question.explain)).toEqual([
    'Describe muchos años.','Representa el espacio.','La leyenda identifica la simbología.'
  ]);
  expect(result.invalid).toEqual(['E01']);
});

test('acepta preguntas Markdown etiquetadas y rechaza claves ausentes', async ({page}) => {
  await openApp(page);
  const markdown=[
    '### Pregunta 1', '¿Qué caracteriza al Paleolítico?',
    '- A) Acero', '- B) Piedra tallada', '- C) Internet', '- D) Escritura',
    'Respuesta correcta: B', 'Explicación: Uso de herramientas líticas.',
    '### Reactivo 2', 'Pregunta: ¿Qué opción es correcta?',
    'A. Uno', 'B. Dos', 'C. Tres', 'D. Cuatro', 'Clave: C',
    '### Pregunta 3', 'Sin clave', 'A) Uno', 'B) Dos', 'C) Tres', 'D) Cuatro'
  ].join('\n');
  const result=await page.evaluate(text=>parseMarkdownQuestionBank(text),markdown);
  expect(result.parsed).toMatchObject([
    {text:'¿Qué caracteriza al Paleolítico?',correct:1,explain:'Uso de herramientas líticas.'},
    {text:'¿Qué opción es correcta?',correct:2}
  ]);
  expect(result.invalid).toEqual(['Pregunta 3 (3)']);
});

test('importa el banco semilla de Historia y mantiene la clave dentro del reactivo', async ({page}) => {
  await openApp(page);
  const markdown = [
    '## 4. BANCO SEMILLA: 32 REACTIVOS ORIGINALES PARA NOA',
    '### H1-Q01 · Básico · identificación',
    '**Pregunta:** ¿Qué caracteriza al Paleolítico?',
    '- A) Acero industrial', '- B) Herramientas líticas', '- C) Escritura', '- D) Agricultura mecanizada',
    '<details><summary>Respuesta para NOA (ocultar durante examen)</summary>',
    '**Clave:** B', '**Justificación:** Uso de piedra tallada.', '**Fuente:** R01', '</details>',
    '### H1-Q02 · Intermedio · análisis',
    '**Pregunta:** ¿Qué evidencia exige cautela?',
    '- A) Un fósil sin contexto', '- B) Una cronología contrastada', '- C) Un mapa fechado', '- D) Una datación repetida',
    '<details>', '**Clave:** A', '**Justificación:** Falta contexto.', '</details>',
    '## 5. PROTOCOLO DE GENERACIÓN DE NUEVOS REACTIVOS'
  ].join('\n');
  const result=await page.evaluate(text=>parseMarkdownQuestionBank(text), markdown);
  expect(result).toEqual({parsed:[
    {ref:'H1-Q01',text:'¿Qué caracteriza al Paleolítico?',options:['Acero industrial','Herramientas líticas','Escritura','Agricultura mecanizada'],correct:1,explain:'Uso de piedra tallada.'},
    {ref:'H1-Q02',text:'¿Qué evidencia exige cautela?',options:['Un fósil sin contexto','Una cronología contrastada','Un mapa fechado','Una datación repetida'],correct:0,explain:'Falta contexto.'}
  ],invalid:[]});
});

test('un banco semilla sin clave o con identificadores repetidos no importa reactivos ambiguos', async ({page}) => {
  await openApp(page);
  const markdown=[
    '## 4. BANCO SEMILLA: 2 REACTIVOS ORIGINALES PARA NOA',
    '### H1-Q01 · Básico', '**Pregunta:** Primera pregunta',
    '- A) Uno','- B) Dos','- C) Tres','- D) Cuatro','**Clave:** A',
    '### H1-Q01 · Básico', '**Pregunta:** Otra pregunta',
    '- A) Cinco','- B) Seis','- C) Siete','- D) Ocho','**Clave:** B',
    '### H1-Q02 · Básico', '**Pregunta:** Sin respuesta',
    '- A) Uno','- B) Dos','- C) Tres','- D) Cuatro'
  ].join('\n');
  const result=await page.evaluate(text=>parseMarkdownQuestionBank(text),markdown);
  expect(result).toEqual({parsed:[],invalid:['H1-Q01','H1-Q01','H1-Q02']});
});

test('reconoce el banco numerado de Geografía y no presume respuestas sin la sección de claves', async ({page}) => {
  await openApp(page);
  const result = await page.evaluate(markdown => parseMarkdownQuestionBank(markdown), geographyBank);
  expect(result).toEqual({parsed:[], invalid:['01 [GEO13_TIEMPO_CLIMA]', '02 [GEO13_DEF]']});
});

test('vincula preguntas y claves numeradas y conserva el apunte y el historial después de recargar', async ({page}) => {
  await openApp(page);
  const markdown = [geographyBank, '## 11. Claves y explicaciones',
    '**02. B.** La humedad del suelo es un factor abiótico.',
    '**01. C.** El clima describe condiciones observadas durante décadas.'].join('\n\n');
  await page.evaluate(text => {
    db=blank();
    db.subjects=[{id:'social',name:'EXCOBA Secundaria · Ciencias sociales'}];
    db.notes=[{id:'geography-13',title:'Geografía — Parte 13',text,subjectId:'social'}];
    db.attempts=[{id:'prior',score:1,total:1,answers:[]}];
    save();
  }, markdown);
  await page.locator('#nav button[data-page="notes"]').click();
  const importBank = () => page.getByRole('button',{name:'Importar reactivos del apunte',exact:true}).click();
  const status = page.locator('#noteQuestionImportStatus');
  await importBank();
  await expect(status).toContainText('2 importados en EXCOBA Secundaria · Ciencias sociales · 0 duplicados · 0 no importables con opciones y clave verificable');
  await importBank();
  await expect(status).toContainText('0 importados en EXCOBA Secundaria · Ciencias sociales · 2 duplicados');
  await page.reload();
  const state = await page.evaluate(() => ({questions:db.questions, note:db.notes[0].text, attemptIds:db.attempts.map(attempt=>attempt.id)}));
  expect(state.note).toBe(markdown);
  expect(state.attemptIds).toEqual(['prior']);
  expect(state.questions).toMatchObject([
    {text:'¿Cuál enunciado expresa un clima y no el tiempo atmosférico de un día?', correct:2,
      explain:'El clima describe condiciones observadas durante décadas.'},
    {text:'¿Cuál es un factor **abiótico**?', options:['Jaguar.','Humedad del suelo.','Hongo.','Mezquite.'], correct:1,
      explain:'La humedad del suelo es un factor abiótico.'}
  ]);
});

test('descarta claves duplicadas y evita tomar respuestas de otro banco con los mismos números', async ({page}) => {
  await openApp(page);
  const markdown = [geographyBank, '## 11. Claves y explicaciones',
    '| 01 | C | El clima se calcula para periodos largos. |',
    '| 01 | A | Clave incompatible. |',
    '## 12. Otro banco de 1 reactivos',
    '**02 [2, GEO_X]** Pregunta de otro banco. A) Primera. B) Segunda. C) Tercera. D) Cuarta.',
    '## 13. Claves y explicaciones',
    '| 02 | D | Explicación del segundo banco. |'].join('\n\n');
  const result = await page.evaluate(text => parseMarkdownQuestionBank(text), markdown);
  expect(result).toEqual({parsed:[{ref:'02 [GEO_X]',text:'Pregunta de otro banco.',
    options:['Primera.','Segunda.','Tercera.','Cuarta.'],correct:3,explain:'Explicación del segundo banco.'}],
    invalid:['01 [GEO13_TIEMPO_CLIMA]', '02 [GEO13_DEF]']});
});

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
  await expect(status).toHaveText('2000 importados en Biología · 0 duplicados · 1 no importables con opciones y clave verificable. Revisa: BIO-ERROR.');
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
  await expect(status).toContainText('0 importados en Biología · 2000 duplicados · 1 no importables con opciones y clave verificable');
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
