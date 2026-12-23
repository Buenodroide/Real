import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valorFalado } from '../../src/ui/voz.js';

test('valores ditados viram centavos', () => {
  const casos = {
    '45,90': 4590, 'R$ 45,90': 4590, '1.234,56': 123456, '1200': 120000, '45.90': 4590, '1.200': 120000,
    'quarenta e cinco reais e noventa centavos': 4590, 'cinco mil cento e vinte': 512000, 'cento e vinte reais': 12000,
    'mil reais': 100000, 'dois mil e quinhentos': 250000, 'noventa centavos': 90, 'trinta e dois reais': 3200,
    '45 reais e 90 centavos': 4590, 'um milhão': 100000000,
  };
  for (const [t, v] of Object.entries(casos)) assert.equal(valorFalado(t), v, t);
  for (const t of ['', 'abacate', 'zero', 'cem reais e cento e vinte centavos']) assert.equal(valorFalado(t), null, t);
});
