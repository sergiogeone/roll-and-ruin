import malakorImg from './assets/malakor.jpg';
import vanguardiaImg from './assets/vanguardia.jpg';
import tejedoraImg from './assets/tejedora.jpg';
import acechadorImg from './assets/acechador.jpg';

export const HERO_DEFINITIONS = [
  {
    id: 'vanguardia',
    name: 'Vanguardia',
    role: 'Tanque / Protector',
    maxHp: 14,
    baseDice: 3,
    baseRerolls: 1,
    color: '#38BDF8',
    accentClass: 'border-sky-500/60 bg-sky-950/30 text-sky-300',
    portrait: vanguardiaImg,
    skillName: 'Muro de Acero',
    skillShort: 'Dado sobrante → +1 Escudo (5+ → +2)',
    skillDesc:
      'Asigna cualquier dado sobrante de tu reserva para ganar 1 Escudo este turno (si el dado es 5 o 6, ganas 2 Escudos).'
  },
  {
    id: 'tejedora',
    name: 'Tejedora',
    role: 'Control / Apoyo',
    maxHp: 10,
    baseDice: 4,
    baseRerolls: 1,
    color: '#A855F7',
    accentClass: 'border-purple-500/60 bg-purple-950/30 text-purple-300',
    portrait: tejedoraImg,
    skillName: 'Manipulación Arcana',
    skillShort: 'Gasta 1 dado → ±1 a otro dado en mesa',
    skillDesc:
      'Gasta 1 dado cualquiera de tu reserva para sumar o restar 1 al valor de otro dado en mesa (tuyo o ya colocado en una carta).'
  },
  {
    id: 'acechador',
    name: 'Acechador',
    role: 'Daño / Precisión',
    maxHp: 11,
    baseDice: 3,
    baseRerolls: 2,
    color: '#10B981',
    accentClass: 'border-emerald-500/60 bg-emerald-950/30 text-emerald-300',
    portrait: acechadorImg,
    skillName: 'Golpe Letal',
    skillShort: '6s al Corazón del Boss → 2 de daño',
    skillDesc:
      'Cuando asignes dados al Corazón del Boss, tus resultados de 6 infligen 2 puntos de daño en lugar de 1.'
  }
];

export const BOSS_MALAKOR = {
  id: 'malakor',
  name: 'Malakor, el Señor de las Cenizas',
  title: 'Señor de la Forja Profunda',
  portrait: malakorImg,
  hpByPlayers: {
    2: 18,
    3: 25
  },
  baseAttack: 2,
  uniqueEffectName: 'Combustión',
  uniqueEffectDesc:
    'Si no se bloquea, cada héroe pierde 1 PV directo (ignora escudos) y el héroe con más cartas equipadas descarta 1.',
  containmentDesc: '2 dados que sumen 9+ (Volátil). Evita que Malakor robe cartas en la siguiente Fase 1.',
  interruptionDesc: 'Un 6 (Volátil). Cancela Combustión esta ronda.',
  heartDesc: 'Acepta dados de 4+ (1 daño c/u; 2 con 6 del Acechador). Solo accesible si no tienes Esbirros enfrentados.'
};

export function createVillainDeck() {
  return [
    {
      uid: 'v-diablillo-1',
      cardId: 'diablillo_igneo',
      name: 'Diablillo Ígneo',
      type: 'esbirro',
      attack: 2,
      lockMode: 'volatile',
      slots: [{ id: 's1', type: 'gte', value: 3, label: '3+' }],
      effectText: 'Hace 2 de daño al héroe enfrentado.',
      rewardText: 'Roba 1 carta de Escenario.',
      reward: { drawScenario: 1, keepScenario: 1, burnVillain: 0, healAll: 0 }
    },
    {
      uid: 'v-diablillo-2',
      cardId: 'diablillo_igneo',
      name: 'Diablillo Ígneo',
      type: 'esbirro',
      attack: 2,
      lockMode: 'volatile',
      slots: [{ id: 's1', type: 'gte', value: 3, label: '3+' }],
      effectText: 'Hace 2 de daño al héroe enfrentado.',
      rewardText: 'Roba 1 carta de Escenario.',
      reward: { drawScenario: 1, keepScenario: 1, burnVillain: 0, healAll: 0 }
    },
    {
      uid: 'v-guardia-1',
      cardId: 'guardia_obsidiana',
      name: 'Guardia de Obsidiana',
      type: 'esbirro',
      attack: 3,
      lockMode: 'locked',
      slots: [
        { id: 's1', type: 'exact', value: 4, label: '4' },
        { id: 's2', type: 'gte', value: 5, label: '5+' }
      ],
      effectText: 'Hace 3 de daño al héroe enfrentado. Dados Bloqueados.',
      rewardText: 'Roba 2 de Escenario (quédate 1).',
      reward: { drawScenario: 2, keepScenario: 1, burnVillain: 0, healAll: 0 }
    },
    {
      uid: 'v-guardia-2',
      cardId: 'guardia_obsidiana',
      name: 'Guardia de Obsidiana',
      type: 'esbirro',
      attack: 3,
      lockMode: 'locked',
      slots: [
        { id: 's1', type: 'exact', value: 4, label: '4' },
        { id: 's2', type: 'gte', value: 5, label: '5+' }
      ],
      effectText: 'Hace 3 de daño al héroe enfrentado. Dados Bloqueados.',
      rewardText: 'Roba 2 de Escenario (quédate 1).',
      reward: { drawScenario: 2, keepScenario: 1, burnVillain: 0, healAll: 0 }
    },
    {
      uid: 'v-piromante',
      cardId: 'piromante_oscuro',
      name: 'Piromante Oscuro',
      type: 'esbirro',
      attack: 2,
      lockMode: 'volatile',
      passiveTag: 'reroll_minus_1',
      slots: [
        { id: 's1', type: 'pair', label: 'Par (1/2)' },
        { id: 's2', type: 'pair', label: 'Par (2/2)' }
      ],
      effectText: 'Hace 2 de daño al héroe enfrentado. Mientras viva, -1 relanzamiento.',
      rewardText: 'Roba 2 de Escenario (quédate 1) + Quema 1 carta del Villano.',
      reward: { drawScenario: 2, keepScenario: 1, burnVillain: 1, healAll: 0 }
    },
    {
      uid: 'v-golem',
      cardId: 'golem_magma',
      name: 'Golem de Magma',
      type: 'esbirro',
      attack: 4,
      lockMode: 'locked',
      slots: [
        { id: 's1', type: 'exact', value: 6, label: '6' },
        { id: 's2', type: 'gte', value: 5, label: '5+' },
        { id: 's3', type: 'gte', value: 4, label: '4+' }
      ],
      effectText: 'Hace 4 de daño al héroe enfrentado. Dados Bloqueados.',
      rewardText: 'Roba 2 de Escenario (quédate 1) + Quema 1 carta del Villano.',
      reward: { drawScenario: 2, keepScenario: 1, burnVillain: 1, healAll: 0 }
    },
    {
      uid: 'v-calor',
      cardId: 'calor_sofocante',
      name: 'Maldición: Calor Sofocante',
      type: 'maldicion',
      attack: 0,
      lockMode: 'locked',
      curseTag: 'no_lend',
      slots: [
        { id: 's1', type: 'exact', value: 5, label: '5' },
        { id: 's2', type: 'exact', value: 5, label: '5' }
      ],
      effectText: 'Persistente: Prohibido prestar dados al inicio del turno.',
      rewardText: 'Todos los héroes curan 1 PV.',
      reward: { drawScenario: 0, keepScenario: 0, burnVillain: 0, healAll: 1 }
    },
    {
      uid: 'v-cadena',
      cardId: 'cadena_hierro',
      name: 'Maldición: Cadena de Hierro',
      type: 'maldicion',
      attack: 0,
      lockMode: 'locked',
      curseTag: 'cancel_first_die',
      slots: [
        { id: 's1', type: 'exact', value: 1, label: '1' },
        { id: 's2', type: 'exact', value: 2, label: '2' },
        { id: 's3', type: 'exact', value: 3, label: '3' }
      ],
      effectText: 'Persistente: El primer dado asignado a cartas/Boss cada turno queda anulado.',
      rewardText: 'Quema 1 carta del Mazo del Villano.',
      reward: { drawScenario: 0, keepScenario: 0, burnVillain: 1, healAll: 0 }
    }
  ];
}

export function createScenarioDeck() {
  return [
    {
      uid: 's-martillo',
      cardId: 'martillo_forja',
      name: 'Martillo de Forja',
      category: 'equipo',
      desc: '+1 Dado base a tu reserva cada turno. (Máx. 2 equipos por héroe).'
    },
    {
      uid: 's-escudo',
      cardId: 'escudo_escoria',
      name: 'Escudo de Escoria',
      category: 'equipo',
      desc: 'Al inicio de la Fase 3, ganas automáticamente 1 Escudo sin gastar dados.'
    },
    {
      uid: 's-amuleto',
      cardId: 'amuleto_brasas',
      name: 'Amuleto de Brasas',
      category: 'equipo',
      desc: '+1 Relanzamiento gratis en cada uno de tus turnos.'
    },
    {
      uid: 's-guanteletes',
      cardId: 'guanteletes_precision',
      name: 'Guanteletes de Precisión',
      category: 'equipo',
      desc: 'Una vez por turno, puedes convertir un dado de 1 en un 6.'
    },
    {
      uid: 's-pocion',
      cardId: 'pocion_vitalidad',
      name: 'Poción de Vitalidad',
      category: 'consumible',
      desc: 'Descarta en cualquier momento para curar 4 PV a cualquier héroe.'
    },
    {
      uid: 's-elixir',
      cardId: 'elixir_coordinacion',
      name: 'Elixir de Coordinación',
      category: 'consumible',
      desc: 'Descarta en el paso de préstamo para prestar hasta 2 dados extra sin límite.'
    },
    {
      uid: 's-derrumbe',
      cardId: 'derrumbe_controlado',
      name: 'Derrumbe Controlado',
      category: 'evento',
      desc: 'Evento Inmediato: Quema las 2 primeras cartas del Mazo del Villano y descarta esta carta.'
    },
    {
      uid: 's-yunque',
      cardId: 'yunque_runico',
      name: 'Yunque Rúnico',
      category: 'consumible',
      desc: 'Descarta en tu turno para desbloquear todos los dados atrapados en una carta.'
    }
  ];
}
