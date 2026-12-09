import test from 'node:test';
import assert from 'node:assert/strict';
import { createParseService } from '../services/parse-service.js';

test('episode parsing preserves structured metadata using the current JSON model contract', async (t) => {
  const previous = process.env.OPENAI_MODEL;
  process.env.OPENAI_MODEL = 'gpt-6-luna';
  t.after(() => {
    if (previous === undefined) delete process.env.OPENAI_MODEL;
    else process.env.OPENAI_MODEL = previous;
  });
  const requests = [];
  const replies = [
    { film_title: '  Top Gun  ' },
    { chapters: [{ time: '00:00:00', title: ' Einführung ' }],
      guests: [' Testgast ', 'Testgast'], topics: ['Flugzeuge', ' Kino '] }
  ];
  const parser = createParseService({ chat: { completions: {
    create: async request => {
      requests.push(request);
      return { choices: [{ message: { content: JSON.stringify(replies[requests.length - 1]) } }] };
    }
  } } });
  assert.deepEqual(await parser.parseEpisode({
    title: 'Synthetische Folge: Top Gun',
    description: '00:00:00 Einführung. Testgast spricht über Flugzeuge und Kino.'
  }), {
    film_title: 'Top Gun',
    chapters: [{ time: '00:00:00', title: 'Einführung' }],
    guests: ['Testgast'], topics: ['Flugzeuge', 'Kino']
  });
  assert.equal(requests.length, 2);
  for (const request of requests) {
    assert.equal(request.model, 'gpt-6-luna');
    assert.equal(request.reasoning_effort, 'none');
    assert.deepEqual(request.response_format, { type: 'json_object' });
    assert.equal(Object.hasOwn(request, 'temperature'), false);
    assert.equal(request.messages[0].role, 'system');
    assert.equal(request.messages[1].role, 'user');
  }
});
