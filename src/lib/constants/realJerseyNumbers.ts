import type { Player } from '@/engine/match/simulator'

/**
 * Mapa de números de camisa reais (2025/2026) dos principais jogadores do Brasil e do mundo.
 * A busca é feita por substring normalizada do nome completo (sem acentos, minúsculo).
 */
const REAL_JERSEY_ENTRIES: [string, number][] = [
  // === CORINTHIANS ===
  ['hugo souza', 1],
  ['matheuzinho', 2],
  ['matheus franca silva', 2],
  ['felix torres', 3],
  ['andre ramalho', 5],
  ['rodrigo garro', 8],
  ['yuri alberto', 9],
  ['memphis depay', 10],
  ['angel romero', 11],
  ['gustavo henrique', 13],
  ['raniele', 14],
  ['matheus bidu', 21],
  ['breno bidon', 27],
  ['andre carrillo', 19],
  ['andre martin carrillo', 19],
  ['gabriel paulista', 4],
  ['jesse lingard', 7],
  ['jesse ellis lingard', 7],
  ['pedro raul', 20],
  ['allan rodrigues', 18],
  ['alex santana', 80],
  ['charles rigon', 35],
  ['hugo farias', 46],
  ['fabrizio angileri', 26],
  ['felipe longo', 40],
  ['kaio cesar', 37],
  ['vitinho', 29],
  ['gui negao', 56],

  // === SANTOS ===
  ['neymar', 10],
  ['gabriel brazao', 77],
  ['joao paulo silva', 1],
  ['gabigol', 9],
  ['gabriel barbosa', 9],
  ['arthur henrique ramos', 8],
  ['arthur melo', 8],
  ['gabriel menino', 25],
  ['lucas verissimo', 4],
  ['luan peres', 14],
  ['joao schmidt', 5],
  ['willian arao', 15],
  ['benjamin rollheiser', 32],
  ['alvaro barreal', 22],
  ['rony', 11],
  ['rodinei', 2],
  ['moises vieira', 21],
  ['gabriel bontempo', 49],

  // === FLAMENGO ===
  ['agustin rossi', 1],
  ['leo ortiz', 3],
  ['leo pereira', 4],
  ['erick pulgar', 5],
  ['ayrton lucas', 6],
  ['luiz araujo', 7],
  ['pedro guilherme', 9],
  ['arrascaeta', 10],
  ['lucas tolentino coelho', 11],
  ['lucas paqueta', 11],
  ['danilo luiz da silva', 13],
  ['nicolas de la cruz', 18],
  ['jorge luiz frello', 21],
  ['jorginho', 21],
  ['alex sandro', 26],
  ['bruno henrique', 27],
  ['gonzalo plata', 50],
  ['samuel dias lino', 16],
  ['saul niguez', 8],
  ['emerson aparecido', 22],
  ['jorge carrascal', 15],

  // === PALMEIRAS ===
  ['carlos miguel', 1],
  ['weverton', 21],
  ['agustin giay', 4],
  ['felipe anderson', 7],
  ['andreas hugo hoelgebaum', 8],
  ['andreas pereira', 8],
  ['vitor roque', 9],
  ['paulo henrique sampaio', 10],
  ['gustavo gomez', 15],
  ['mauricio magalhaes', 18],
  ['ramon sosa', 19],
  ['jhon arias', 21],
  ['joaquin piquerez', 22],
  ['raphael veiga', 23],
  ['murilo cerqueira', 26],
  ['jose manuel alberto lopez', 42],
  ['flaco lopez', 42],
  ['marlon freitas', 17],
  ['emiliano martinez', 32],
  ['lucas evangelista', 30],

  // === SÃO PAULO ===
  ['rafael pires', 23],
  ['robert arboleda', 5],
  ['lucas rodrigues moura', 7],
  ['lucas moura', 7],
  ['jonathan calleri', 9],
  ['luciano da rocha', 10],
  ['wendell nascimento', 18],
  ['alisson', 25],
  ['pablo goncalves maia', 29],
  ['marcos antonio', 20],
  ['damian bobadilla', 21],
  ['cedric ricardo', 6],
  ['andre silva', 17],
  ['aldemir ferreira', 11],

  // === FLUMINENSE / BOTAFOGO / ATLÉTICO-MG / CRUZEIRO / INTER / GRÊMIO / BAHIA ===
  ['thiago emiliano da silva', 3],
  ['thiago silva', 3],
  ['givanildo vieira', 7],
  ['hulk', 7],
  ['german ezequiel cano', 14],
  ['guilherme arana', 13],
  ['john kennedy', 9],
  ['yeferson soteldo', 10],
  ['luciano acosta', 10],
  ['jefferson savarino', 10],
  ['alex nicolao telles', 13],
  ['alex telles', 13],
  ['hakim ziyech', 22],
  ['junior santos', 11],
  ['arthur mendonca cabral', 9],
  ['gustavo henrique furtado scarpa', 10],
  ['frederico rodrigues de paula', 8],
  ['renan augusto lodi', 12],
  ['dudu', 7],
  ['everson', 22],
  ['bernard anicio', 20],
  ['gerson', 8],
  ['matheus fellipe costa pereira', 10],
  ['matheus pereira', 10],
  ['fabricio bruno', 15],
  ['kaio jorge', 19],
  ['lucas romero', 29],
  ['william de asevedo', 12],
  ['gabriel pec', 11],
  ['alan patrick', 10],
  ['alexandro bernabei', 26],
  ['guillermo alfonso maripan', 4],
  ['gabriel ivan mercado', 25],
  ['martin christensen braithwaite', 22],
  ['mathias villasanti', 20],
  ['fabian balbuena', 4],
  ['jean lucas', 6],
  ['caio alexandre', 19],
  ['luciano juba', 46],
  ['rodrigo nestor', 11],
  ['willian jose', 12],

  // === REAL MADRID ===
  ['thibaut', 1],
  ['courtois', 1],
  ['eder gabriel militao', 3],
  ['jude victor william bellingham', 5],
  ['bellingham', 5],
  ['eduardo celmi camavinga', 6],
  ['vinicius jose paixao', 7],
  ['vinicius junior', 7],
  ['federico santiago valverde', 8],
  ['kylian mbappe', 9],
  ['rodrygo silva', 11],
  ['trent john alexander-arnold', 66],
  ['aurelien djani tchouameni', 14],
  ['arda guler', 15],
  ['endrick felipe', 16],
  ['brahim abdelkader', 21],
  ['antonio rudiger', 22],
  ['bernardo silva', 20],
  ['ibrahima konate', 5],
  ['denzel justus', 2],
  ['marc cucurella', 3],

  // === BARCELONA ===
  ['pau cubarsi', 2],
  ['alejandro balde', 3],
  ['pablo martin paez', 6],
  ['gavi', 6],
  ['pedri', 8],
  ['lamine yamal', 19],
  ['raphael dias belloli', 11],
  ['raphinha', 11],
  ['rodrigo hernandez cascante', 16],
  ['daniel olmo', 20],
  ['frenkie de jong', 21],
  ['jules olivier kounde', 23],
  ['fermin lopez', 16],
  ['joao pedro cavaco cancelo', 2],
  ['gabriel fernando de jesus', 9],
  ['andreas bodtker christensen', 15],
  ['eric garcia', 24],

  // === PREMIER LEAGUE & EUROPA ===
  ['erling braut haland', 9],
  ['erling haaland', 9],
  ['philip walter foden', 47],
  ['ruben dos santos gato', 3],
  ['josko gvardiol', 24],
  ['mateo kovacic', 8],
  ['jeremy baffour doku', 11],
  ['jack peter grealish', 10],
  ['gianluigi donnarumma', 99],
  ['enzo jeremias fernandez', 8],
  ['bukayo ayoyinka', 7],
  ['declan rice', 41],
  ['martin odegaard', 8],
  ['william alain andre gabriel saliba', 2],
  ['gabriel dos santos magalhaes', 6],
  ['bruno guimaraes', 39],
  ['viktor einar gyokeres', 9],
  ['kai lukas havertz', 29],
  ['david raya', 22],
  ['cole jermaine palmer', 20],
  ['moises isaac caicedo', 25],
  ['estevao', 41],
  ['reece lewis james', 24],
  ['florian richard wirtz', 10],
  ['alexander isak', 14],
  ['alexis mac allister', 10],
  ['dominik szoboszlai', 8],
  ['cody mathes gakpo', 18],
  ['virgil van dijk', 4],
  ['ryan jiro gravenberch', 38],
  ['lautaro javier martinez', 10],
  ['alessandro bastoni', 95],
  ['nicolo barella', 23],
  ['hakan calhanoglu', 20],
  ['marcus lilian thuram', 9],
  ['federico dimarco', 32],
  ['john stones', 5],
  ['christian mate pulisic', 11],
  ['mike peterson maignan', 16],
  ['masour ousmane dembele', 10],
  ['achraf hakimi', 2],
  ['khvicha kvaratskhelia', 7],
  ['vitor machado ferreira', 17],
  ['joao pedro goncalves neves', 87],
  ['desire nonka-maho doue', 14],
  ['marcos aoas correa', 5],
  ['nuno alexandre tavares mendes', 25],
  ['warren marie jean-pierre zaire-emery', 33],
  ['harry kane', 9],
  ['jamal musiala', 42],
  ['lionel messi', 10],
  ['cristiano ronaldo', 7],
]

const POS_NUMBER_POOLS: Record<string, number[]> = {
  GK: [1, 12, 23, 31, 40, 13],
  RB: [2, 22, 12, 24, 32, 15],
  CB: [3, 4, 5, 13, 15, 25, 26, 33],
  LB: [6, 16, 21, 3, 26, 36],
  DM: [5, 14, 15, 16, 25, 28, 18],
  CM: [8, 18, 20, 14, 17, 27, 28, 30],
  AM: [10, 20, 11, 21, 18, 24],
  LW: [11, 7, 17, 19, 27, 29],
  RW: [7, 11, 17, 21, 27, 30],
  ST: [9, 19, 29, 18, 20, 99],
  CF: [9, 10, 19, 20, 11, 29],
}

function normalizeName(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function lookupRealJerseyNumber(fullName: string): number | null {
  const norm = normalizeName(fullName)
  if (!norm) return null
  for (const [pattern, num] of REAL_JERSEY_ENTRIES) {
    if (norm.includes(pattern)) return num
  }
  return null
}

/**
 * Atribui números de camisa reais e sem repetição para todos os jogadores de um elenco/escalação.
 * Retorna um mapa `player.id -> numeroDaCamisa`.
 */
export function assignSquadJerseyNumbers(
  players: Array<{ id: string; first_name?: string; last_name?: string; full_name?: string; position?: string }>
): Record<string, number> {
  const result: Record<string, number> = {}
  const used = new Set<number>()

  // 1ª passada: atribui números reais conhecidos (ex: Memphis #10, Garro #8, Hugo Souza #1, Neymar #10)
  for (const p of players) {
    const full = p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim()
    const realNum = lookupRealJerseyNumber(full)
    if (realNum !== null && !used.has(realNum)) {
      result[p.id] = realNum
      used.add(realNum)
    }
  }

  // 2ª passada: atribui números autênticos por posição sem duplicar no time
  for (const p of players) {
    if (result[p.id] !== undefined) continue
    const pos = (p.position || 'CM').toUpperCase()
    const pool = POS_NUMBER_POOLS[pos] || POS_NUMBER_POOLS.CM
    let chosen: number | null = null
    for (const candidate of pool) {
      if (!used.has(candidate)) {
        chosen = candidate
        break
      }
    }
    if (chosen === null) {
      for (let n = 1; n <= 99; n++) {
        if (!used.has(n)) {
          chosen = n
          break
        }
      }
    }
    const finalNum = chosen ?? 99
    result[p.id] = finalNum
    used.add(finalNum)
  }

  return result
}

export function getPlayerJerseyNumber(
  player: Pick<Player, 'id' | 'first_name' | 'last_name' | 'position'>,
  squadMap?: Record<string, number>,
  fallbackIndex = 0
): number {
  if (squadMap && squadMap[player.id] !== undefined) {
    return squadMap[player.id]
  }
  const real = lookupRealJerseyNumber(`${player.first_name || ''} ${player.last_name || ''}`)
  if (real !== null) return real
  return fallbackIndex + 1
}
