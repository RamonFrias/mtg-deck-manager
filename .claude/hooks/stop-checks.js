'use strict';
// Stop · roda H6 (build-check) e depois H7 (domain-tests), em sequência.
// Ficam num processo só porque, em paralelo, os dois compilariam os mesmos projetos ao mesmo
// tempo e brigariam pelos arquivos de obj/. Se o build falhar, os testes nem rodam.
// Com falha, devolve "block" e o Claude continua corrigindo (até 3 vezes seguidas; depois só avisa).

const L = require('./lib');
const buildCheck = require('./build-check');
const domainTests = require('./domain-tests');

const MAX_BLOCKS = 3;

L.main((evt) => {
  const build = buildCheck.check(evt);
  const tests = build.failures.length ? { ran: false, failures: [], passed: [], notes: [] } : domainTests.check(evt);

  const failures = [...build.failures, ...tests.failures];
  const passed = [...build.passed, ...tests.passed];
  const notes = [...build.notes, ...tests.notes];
  if (!build.ran && !tests.ran && !notes.length) return;

  const noteText = notes.length ? `\nAvisos: ${notes.join('; ')}.` : '';
  if (!failures.length) {
    L.clearState(evt, 'stop-blocks');
    L.emit({ systemMessage: `[stop-checks] OK: ${passed.join(', ') || 'nada para rodar'}${noteText}` });
    return;
  }

  const blocks = L.readState(evt, 'stop-blocks', 0);
  if (blocks >= MAX_BLOCKS) {
    L.clearState(evt, 'stop-blocks');
    L.emit({ systemMessage: `[stop-checks] Ainda há falhas depois de ${MAX_BLOCKS} tentativas:\n${failures.join('\n\n').slice(0, 1500)}${noteText}` });
    return;
  }
  L.writeState(evt, 'stop-blocks', blocks + 1);
  L.emit({
    decision: 'block',
    reason: `[stop-checks] Build ou testes falharam (tentativa ${blocks + 1}/${MAX_BLOCKS}). Corrija antes de encerrar:\n\n` +
      `${failures.join('\n\n').slice(0, 6000)}${noteText}`,
  });
});
