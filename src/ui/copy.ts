import { gradeLabel, GRADE_SYMBOLS, GRADES, phaseLabel } from '../review'
import type { Grade, Language, Phase, Score } from './types'

const en = {
  workspace: 'Analysis workspace', analysis: 'Game analysis', ready: 'Ready to analyze',
  importGame: 'Import game', history: 'Recent games', loadDemo: 'Try a sample game',
  newAnalysis: 'New analysis', close: 'Close', pgnText: 'PGN', fen: 'FEN', chessCom: 'Chess.com',
  importHint: 'Open a completed game or start from a position.',
  pgnLabel: 'PGN notation', pgnPlaceholder: 'Paste a PGN game here…', upload: 'Choose PGN file',
  openGame: 'Open game', positionLabel: 'FEN position', positionPlaceholder: 'Paste a full FEN position…',
  openPosition: 'Open position', startPosition: 'Starting position',
  username: 'Chess.com username', month: 'Archive month (optional)', findGames: 'Find games',
  archiveNotice: 'ChessLens is an independent project unaffiliated with Chess.com.',
  downloadPgn: 'Download PGN', chooseMonth: 'Enter a username and month to get a direct PGN download link.',
  downloadHint: 'Download the monthly file from Chess.com, then choose it here to pick a game.',
  pickGame: 'Select a game', filterGames: 'Search by player, date or moves', noMatches: 'No matching games.',
  clearPgn: 'Clear list', moreGames: 'Show more games', emptyPgn: 'No games were found in the file.',
  unsupported: 'Unsupported variant', unknownResult: 'No result',
  monthsHint: 'Leave the month blank for the latest archive.', noRecent: 'Imported games and positions will appear here.',
  loading: 'Loading…', fileError: 'The PGN file could not be read.',
  white: 'White', black: 'Black', toMove: 'to move', flip: 'Flip board', bestArrow: 'Best-move arrow',
  chessboard: 'Chessboard', selectPromotion: 'Promote pawn', queen: 'Queen', rook: 'Rook', bishop: 'Bishop', knight: 'Knight',
  cancel: 'Cancel', previous: 'Previous move', next: 'Next move', first: 'First position', last: 'Final position',
  start: 'Start', mainLine: 'Main line', variation: 'Variation', backToGame: 'Back to main line',
  review: 'Review', moves: 'Moves', stats: 'Statistics', engine: 'Stockfish analysis', inBrowser: 'Local engine',
  live: 'Analyzing', complete: 'Complete', stopped: 'Stopped', failed: 'Engine error', depth: 'Depth',
  lines: 'Lines', runGame: 'Review game', runPosition: 'Analyze position', stop: 'Stop',
  analysisProgress: 'Analysis progress', analyzed: 'positions', engineLines: 'Engine lines',
  noEngineLines: 'Analyze this position to see the engine’s candidate lines.',
  coach: 'Move coach', coachEmpty: 'Run a game review and select a move to see its evaluation.',
  loss: 'Centipawn loss', expectedScore: 'Expected score', bestMove: 'Best move', playedMove: 'Played move',
  playLine: 'Explore variation', noMoves: 'Moves will appear here as you explore.',
  noStats: 'Review the game to calculate move quality and accuracy.', accuracy: 'Accuracy',
  averageLoss: 'Average centipawn loss', moveQuality: 'Move quality', phases: 'Game phases', moveCount: 'moves',
  phasesAccuracy: 'Accuracy by phase', turningPoints: 'Key moments', majorMistakes: 'Major mistakes',
  noKeyMoves: 'No key moments in the analyzed moves.', noMistakes: 'No major mistakes in the analyzed moves.',
  evaluation: 'Evaluation', evalPerspective: 'White’s perspective',
  graphEmpty: 'Game evaluations will appear here as positions are analyzed.', evaluationGraph: 'Evaluation graph by half-move',
  analysisBoard: 'Analysis board', noOpening: 'Independent position', sample: 'Sample game',
  keyboard: 'Use ← and → to navigate', exportSource: 'Source code', licenses: 'Licenses',
  gamesFound: 'Games found', abortSearch: 'No completed standard games found in this archive.',
  noGrade: 'Awaiting review',
}

type Copy = Record<keyof typeof en, string>

const ko: Copy = {
  workspace: '분석 작업공간', analysis: '경기 분석', ready: '분석 준비',
  importGame: '경기 가져오기', history: '최근 경기', loadDemo: '예제 경기 열기',
  newAnalysis: '새 분석', close: '닫기', pgnText: 'PGN', fen: 'FEN', chessCom: 'Chess.com',
  importHint: '종료된 경기를 열거나 원하는 포지션에서 시작하세요.',
  pgnLabel: 'PGN 기보', pgnPlaceholder: '이곳에 PGN 기보를 붙여넣으세요…', upload: 'PGN 파일 선택',
  openGame: '경기 열기', positionLabel: 'FEN 포지션', positionPlaceholder: '전체 FEN을 붙여넣으세요…',
  openPosition: '포지션 열기', startPosition: '초기 배치',
  username: 'Chess.com 사용자 이름', month: '경기 월 (선택)', findGames: '경기 검색',
  archiveNotice: 'ChessLens는 Chess.com과 제휴 관계가 없는 독립 프로젝트입니다.',
  downloadPgn: 'PGN 다운로드', chooseMonth: '사용자 이름과 경기 월을 입력하면 PGN 다운로드 링크가 표시됩니다.',
  downloadHint: 'Chess.com에서 월별 PGN을 내려받은 뒤 여기에서 파일을 선택하세요.',
  pickGame: '분석할 경기 선택', filterGames: '선수 이름, 날짜, 첫 수로 검색', noMatches: '검색 조건에 맞는 경기가 없습니다.',
  clearPgn: '목록 비우기', moreGames: '경기 더 보기', emptyPgn: '파일에 기보가 없습니다.',
  unsupported: '지원하지 않는 변형 체스', unknownResult: '결과 미기록',
  monthsHint: '월을 비우면 가장 최근 경기 기록을 조회합니다.', noRecent: '가져온 경기와 포지션이 여기에 표시됩니다.',
  loading: '불러오는 중…', fileError: 'PGN 파일을 읽을 수 없습니다.',
  white: '백', black: '흑', toMove: '차례', flip: '체스판 뒤집기', bestArrow: '최선수 화살표',
  chessboard: '체스판', selectPromotion: '폰 승격', queen: '퀸', rook: '룩', bishop: '비숍', knight: '나이트',
  cancel: '취소', previous: '이전 수', next: '다음 수', first: '처음', last: '마지막',
  start: '시작', mainLine: '본선', variation: '변형 수순', backToGame: '본선으로 돌아가기',
  review: '리뷰', moves: '기보', stats: '통계', engine: 'Stockfish 분석', inBrowser: '로컬 엔진',
  live: '분석 중', complete: '분석 완료', stopped: '중단됨', failed: '엔진 오류', depth: '깊이',
  lines: '수순 수', runGame: '경기 리뷰', runPosition: '포지션 분석', stop: '중단',
  analysisProgress: '분석 진행률', analyzed: '포지션', engineLines: '엔진 추천 수순',
  noEngineLines: '포지션을 분석하면 엔진 추천 수순이 표시됩니다.',
  coach: '착수 코치', coachEmpty: '경기를 리뷰한 뒤 수를 선택하면 평가를 볼 수 있습니다.',
  loss: '센티폰 손실', expectedScore: '예상 득점률', bestMove: '최선수', playedMove: '실제 착수',
  playLine: '변형 수순 살펴보기', noMoves: '진행하면서 둔 수를 이곳에서 확인할 수 있습니다.',
  noStats: '경기를 리뷰하면 착수 품질과 정확도가 계산됩니다.', accuracy: '정확도',
  averageLoss: '평균 센티폰 손실', moveQuality: '착수 품질', phases: '경기 구간', moveCount: '수',
  phasesAccuracy: '구간별 정확도', turningPoints: '주요 전환점', majorMistakes: '주요 실수',
  noKeyMoves: '분석된 수에서 주요 전환점을 찾지 못했습니다.', noMistakes: '분석된 수에서 주요 실수를 찾지 못했습니다.',
  evaluation: '평가값', evalPerspective: '백 기준',
  graphEmpty: '포지션이 분석되면 경기 평가값이 이곳에 표시됩니다.', evaluationGraph: '착수별 평가 그래프',
  analysisBoard: '분석 보드', noOpening: '독립 포지션', sample: '예제 경기',
  keyboard: '← 및 → 키로 이동', exportSource: '소스 코드', licenses: '라이선스',
  gamesFound: '검색 결과', abortSearch: '이 월의 기록에 종료된 표준 체스 경기가 없습니다.',
  noGrade: '리뷰 대기',
}

export const copy = { en, ko }

export { GRADES as grades, GRADE_SYMBOLS as gradeSymbols }

export function gradeName(language: Language, grade: Grade): string {
  return gradeLabel(grade, language)
}

export function phaseName(language: Language, phase: Phase): string {
  return phaseLabel(phase, language)
}

export function scoreLabel(score?: Score): string {
  if (!score) return '—'
  if ('mate' in score) return score.mate === 0 ? '#' : `${score.mate < 0 ? '−' : '+'}M${Math.abs(score.mate)}`
  if (score.cp === 0) return '0.00'
  return `${score.cp < 0 ? '−' : '+'}${(Math.abs(score.cp) / 100).toFixed(2)}`
}

export function scoreValue(score: Score, mateValue: number): number {
  if ('cp' in score) return score.cp
  if (score.winner) return (score.winner === 'w' ? 1 : -1) * mateValue
  return Math.sign(score.mate) * mateValue
}

export function percentLabel(value: number | null): string {
  return value === null ? '—' : `${value.toFixed(1)}%`
}
