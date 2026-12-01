const {test, expect} = require('@playwright/test');
const {openApp} = require('./fixtures.cjs');

const noteText = [
  '## 13. Ejercicios originales de práctica',
  '**E01 — Escala.** En un mapa, 7 cm equivalen a ¿cuántos km?',
  '**E02 — Concepto.** ¿Qué debes consultar para identificar un símbolo?',
  '### 13.1 Respuestas comentadas',
  '| E01 | **7 km**. Cada centímetro representa 1 km. |',
  '| E02 | La **leyenda** del mapa. |'
].join('\n');

test('practica respuestas libres, conserva borrador y autoevaluación tras recargar', async ({page}) => {
  await openApp(page);
  await page.evaluate(text => {
    db=blank();
    db.notes=[{id:'geo-4',title:'Geografía Parte 4',text,subjectId:''}];
    db.attempts=[{id:'existing',score:1,total:1,answers:[]}];
    save();
  }, noteText);
  await page.locator('#nav button[data-page="notes"]').click();
  await page.getByRole('button',{name:'Practicar respuestas libres del apunte'}).click();
  await expect(page.locator('#freePracticeProgress')).toContainText('1 de 2');
  await page.locator('#freePracticeDraft').fill('Siete kilómetros');
  await page.getByRole('button',{name:'Ver respuesta comentada'}).click();
  await expect(page.locator('#freePracticeAnswer')).toContainText('7 km');
  await page.getByRole('button',{name:'Parcial',exact:true}).click();
  await page.getByRole('button',{name:'Siguiente'}).click();
  await expect(page.locator('#freePracticeProgress')).toContainText('2 de 2');
  await page.reload();
  await page.locator('#nav button[data-page="notes"]').click();
  await page.getByRole('button',{name:'Practicar respuestas libres del apunte'}).click();
  await expect(page.locator('#freePracticeProgress')).toContainText('2 de 2');
  await page.getByRole('button',{name:'Anterior'}).click();
  await expect(page.locator('#freePracticeDraft')).toHaveValue('Siete kilómetros');
  await expect(page.locator('#freePracticeStatus')).toContainText('parcial');
  expect(await page.evaluate(() => db.attempts.map(item=>item.id))).toEqual(['existing']);
});

test('reconoce respuestas esperadas de Geografía Parte 12 sin opciones inventadas', async ({page}) => {
  await openApp(page);
  const text=['## 7. Banco de reactivos originales para NOA (24)',
    '### GEO12-Q01 | FÁCIL | Identificar',
    '**Pregunta:** ¿Qué río desemboca en el Mediterráneo?',
    '**Respuesta esperada:** Nilo.',
    '**Explicación:** Cruza el noreste de África.'].join('\n');
  const result=await page.evaluate(text=>NOA_FREE_RESPONSE_PRACTICE.parse(text),text);
  expect(result).toEqual([{id:'GEO12-Q01',text:'¿Qué río desemboca en el Mediterráneo?',
    expected:'Nilo.',explanation:'Cruza el noreste de África.'}]);
});

test.describe('PWA de respuestas libres', () => {
test.use({serviceWorkers:'allow'});
test('la práctica se puede usar a 320 px y su módulo queda disponible offline', async ({page,context}) => {
  await page.setViewportSize({width:320,height:700});
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(async () => {
    const cache=await caches.open((await caches.keys()).find(name=>name.endsWith(':v6-110')));
    return Boolean(await cache.match('./excoba_patch_free_response_practice.js'));
  })).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await page.locator('#nav button[data-page="notes"]').click();
  await expect(page.getByRole('button',{name:'Practicar respuestas libres del apunte'})).toBeVisible();
  expect(await page.evaluate(() => Boolean(window.NOA_FREE_RESPONSE_PRACTICE))).toBe(true);
});
});
