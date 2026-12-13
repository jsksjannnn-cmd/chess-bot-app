import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeMove, parsePgn } from '../src/chess-analysis.js'
import { buildCsv } from '../src/report.js'

test('parsePgn reads headers and legal move history', () => {
    const game = parsePgn('[White "Ada"]\n[Black "Babbage"]\n\n1. e4 e5 2. Nf3 Nc6 *')

    assert.equal(game.headers.White, 'Ada')
    assert.equal(game.headers.Black, 'Babbage')
    assert.deepEqual(game.moves.map(({ san }) => san), ['e4', 'e5', 'Nf3', 'Nc6'])
    assert.equal(game.moves[0].before.split(' ')[1], 'w')
})

test('parsePgn rejects empty and move-free input', () => {
    assert.throws(() => parsePgn('  '), /Вставьте партию/)
    assert.throws(() => parsePgn('[Event "Empty"]\n\n*'), /не найдены ходы/)
    assert.throws(() => parsePgn('not a pgn'), /Проверьте формат записи ходов/)
})

test('analyzeMove returns an engine recommendation and bounded loss', () => {
    const { moves } = parsePgn('1. e4 e5 2. Nf3 Nc6 *')
    const result = analyzeMove(moves[0], 2)

    assert.equal(typeof result.bestSan, 'string')
    assert.equal(typeof result.loss, 'number')
    assert.equal(typeof result.evalScore, 'number')
    assert.ok(result.loss >= 0)
    assert.ok(result.verdict.length > 0)
    assert.equal(typeof analyzeMove(moves[1], 2).bestSan, 'string')
    assert.throws(() => analyzeMove(moves[0], 5), /доступных уровней/)
})

test('buildCsv exports completed recommendations and guards spreadsheet formulas', () => {
    const game = parsePgn('[White "=1+1"]\n\n1. e4 *')
    const result = analyzeMove(game.moves[0], 2)
    const csv = buildCsv(game.headers, game.moves, [result])

    assert.ok(csv.startsWith('\uFEFF'))
    assert.match(csv, /"'=1\+1"/)
    assert.match(csv, /"e4"/)
    assert.throws(() => buildCsv(game.headers, game.moves, []), /завершите анализ/)
})
