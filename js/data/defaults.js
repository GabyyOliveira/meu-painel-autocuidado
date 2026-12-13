// Rotina inicial da Gabyy. Tudo aqui pode ser editado dentro do app.
// days: 0 = domingo … 6 = sábado

export const CATEGORIES = [
  { id: 'manha',       name: 'Rotina da manhã',  icon: 'sun' },
  { id: 'alimentacao', name: 'Alimentação',      icon: 'bowl' },
  { id: 'treino',      name: 'Atividade física', icon: 'bolt' },
  { id: 'autocuidado', name: 'Autocuidado',      icon: 'heart' },
  { id: 'noite',       name: 'Rotina da noite',  icon: 'moon' },
];

const ALL = [0, 1, 2, 3, 4, 5, 6];
const UTEIS = [1, 2, 3, 4, 5];
const TREINO_CEDO = [1, 2, 4];   // seg, ter, qui às 7h
const SEM_TREINO_CEDO = [3, 5];  // qua, sex
const FDS = [0, 6];

export const DEFAULT_HABITS = [
  // Manhã
  { id: 'acordar-6',   cat: 'manha', title: 'Acordar',             time: '06:00', days: TREINO_CEDO },
  { id: 'acordar-7',   cat: 'manha', title: 'Acordar',             time: '07:00', days: SEM_TREINO_CEDO },
  { id: 'acordar-8',   cat: 'manha', title: 'Acordar',             time: '08:00', days: FDS },
  { id: 'oracoes',     cat: 'manha', title: 'Orações',             days: ALL },
  { id: 'banho',       cat: 'manha', title: 'Banho',               days: ALL },
  { id: 'higiene-m',   cat: 'manha', title: 'Higiene pessoal',     days: ALL },
  { id: 'skin-m',      cat: 'manha', title: 'Skincare da manhã',   note: 'Limpeza, hidratante e protetor solar', days: ALL },
  { id: 'arrumar',     cat: 'manha', title: 'Me arrumar para trabalhar', time: '08:50', days: UTEIS },

  // Alimentação
  { id: 'pre-treino',  cat: 'alimentacao', title: 'Pré-treino leve', note: 'Uma fruta ou meio pão de queijo', time: '06:10', days: TREINO_CEDO },
  { id: 'pre-treino-sab', cat: 'alimentacao', title: 'Pré-treino leve', note: 'Uma fruta ou meio pão de queijo', time: '08:20', days: [6] },
  { id: 'cafe-treino', cat: 'alimentacao', title: 'Café da manhã', note: 'Depois do treino', time: '08:40', days: TREINO_CEDO },
  { id: 'cafe',        cat: 'alimentacao', title: 'Café da manhã', time: '07:45', days: SEM_TREINO_CEDO },
  { id: 'cafe-sab',    cat: 'alimentacao', title: 'Café da manhã', note: 'Depois do treino', time: '10:30', days: [6] },
  { id: 'cafe-dom',    cat: 'alimentacao', title: 'Café da manhã', days: [0] },
  { id: 'almoco',      cat: 'alimentacao', title: 'Almoço', time: '12:00', days: ALL },
  { id: 'lanche',      cat: 'alimentacao', title: 'Lanche da tarde', time: '16:00', days: [0, 1, 2, 4, 6] },
  { id: 'lanche-qua',  cat: 'alimentacao', title: 'Lanche reforçado', note: 'Antes do Muay Thai', time: '17:30', days: [3] },
  { id: 'lanche-sex',  cat: 'alimentacao', title: 'Lanche da tarde', note: 'Antes do Muay Thai', time: '16:30', days: [5] },
  { id: 'jantar',      cat: 'alimentacao', title: 'Jantar', time: '19:00', days: [0, 1, 2, 4, 6] },
  { id: 'jantar-qua',  cat: 'alimentacao', title: 'Jantar', note: 'Depois do treino', time: '20:30', days: [3] },
  { id: 'jantar-sex',  cat: 'alimentacao', title: 'Jantar', note: 'Depois do treino', time: '19:45', days: [5] },
  { id: 'agua',        cat: 'alimentacao', title: 'Água', kind: 'water', days: ALL },
  { id: 'marmitas',    cat: 'alimentacao', title: 'Preparar marmitas da semana', time: '16:30', days: [0] },

  // Atividade física (kind: workout aparece também na tela Treinos)
  { id: 'treino-seg', cat: 'treino', kind: 'workout', title: 'Musculação A', note: 'Glúteos e posteriores', time: '07:00', duration: 60, days: [1] },
  { id: 'treino-ter', cat: 'treino', kind: 'workout', title: 'Beach vôlei',  note: 'Condicionamento',       time: '',     duration: 60, days: [2] },
  { id: 'treino-qua', cat: 'treino', kind: 'workout', title: 'Muay Thai',    note: 'Condicionamento',       time: '19:00', duration: 60, days: [3] },
  { id: 'treino-qui', cat: 'treino', kind: 'workout', title: 'Musculação B', note: 'Superiores e abdômen',  time: '07:00', duration: 60, days: [4] },
  { id: 'treino-sex', cat: 'treino', kind: 'workout', title: 'Muay Thai',    note: 'Condicionamento',       time: '18:00', duration: 60, days: [5] },
  { id: 'treino-sab', cat: 'treino', kind: 'workout', title: 'Musculação C', note: 'Glúteos e quadríceps',  time: '09:00', duration: 60, days: [6] },
  { id: 'alongar',    cat: 'treino', title: 'Alongamento ou mobilidade', note: '10 minutos', days: [0, 2, 3, 5] },

  // Autocuidado
  { id: 'pausa',      cat: 'autocuidado', title: 'Pausa: água e alongar', time: '15:30', days: UTEIS },
  { id: 'hidratacao', cat: 'autocuidado', title: 'Hidratação corporal', days: ALL },
  { id: 'esfoliacao', cat: 'autocuidado', title: 'Esfoliação', note: 'Rosto e corpo', days: [6] },
  { id: 'cabelo',     cat: 'autocuidado', kind: 'hair', title: 'Cronograma capilar', note: 'Cabelo com progressiva: shampoo sem sal', days: [6] },

  // Noite
  { id: 'organizar',  cat: 'noite', title: 'Organizar o ambiente', time: '21:30', days: ALL },
  { id: 'preparar',   cat: 'noite', title: 'Preparar o dia seguinte', days: ALL },
  { id: 'higiene-n',  cat: 'noite', title: 'Higiene pessoal', days: ALL },
  { id: 'skin-n',     cat: 'noite', title: 'Skincare da noite', note: 'Limpeza e hidratante', days: ALL },
  { id: 'dormir',     cat: 'noite', title: 'Dormir', time: '22:30', days: ALL },
];

// Frases discretas, uma por dia
export const QUOTES = [
  'Feito com carinho vale mais do que feito com perfeição.',
  'Um passo pequeno hoje ainda é um passo.',
  'Cuidar de você também é prioridade.',
  'Constância é gentileza repetida.',
  'Você não precisa de um dia perfeito, só de um dia bom.',
  'Descansar também faz parte do treino.',
  'O que você faz todo dia importa mais do que o que faz de vez em quando.',
  'Recomeçar no meio do dia também vale.',
  'Seu ritmo é o ritmo certo.',
  'Pequenos cuidados, grandes mudanças.',
  'Hoje, faça o possível. Amanhã, de novo.',
  'Seu corpo agradece cada copo de água.',
  'Progresso não é linha reta.',
  'Você está construindo algo que dura.',
];

// Blocos do painel inicial (você escolhe quais aparecem e a ordem)
export const WIDGETS = {
  agua:       { name: 'Água',              desc: 'Copo animado e registro rápido', size: 'one' },
  checklist:  { name: 'Checklist de hoje', desc: 'Marque os itens sem sair do painel', size: 'one' },
  proximos:   { name: 'Próximos',          desc: 'O que vem a seguir no seu dia', size: 'one' },
  calendario: { name: 'Calendário',        desc: 'O mês em cores, pelo seu progresso', size: 'one' },
  compras:    { name: 'Compras',           desc: 'O que está na hora de repor', size: 'one' },
  corpo:      { name: 'Corpo',             desc: 'Peso, IMC e evolução', size: 'one' },
  semana:     { name: 'Semana de treinos', desc: 'Seus treinos de segunda a domingo', size: 'one' },
  frase:      { name: 'Frase do dia',      desc: 'Uma lembrança gentil', size: 'one' },
};
export const DEFAULT_DASHBOARD = ['agua', 'checklist', 'proximos', 'calendario', 'compras', 'corpo', 'semana', 'frase'];

// Lista de compras
export const SHOP_CATS = [
  { id: 'mercado', name: 'Mercado' },
  { id: 'higiene', name: 'Higiene' },
  { id: 'beleza',  name: 'Beleza' },
  { id: 'casa',    name: 'Casa' },
  { id: 'outros',  name: 'Outros' },
];
export const SHOP_SUGGESTIONS = [
  { name: 'Protetor solar', cat: 'beleza', lastsDays: 60 },
  { name: 'Shampoo sem sal', cat: 'beleza', lastsDays: 45 },
  { name: 'Hidratante corporal', cat: 'beleza', lastsDays: 45 },
  { name: 'Sabonete facial', cat: 'beleza', lastsDays: 60 },
  { name: 'Frango', cat: 'mercado', lastsDays: 7 },
  { name: 'Arroz', cat: 'mercado', lastsDays: 30 },
  { name: 'Feijão', cat: 'mercado', lastsDays: 30 },
  { name: 'Frutas', cat: 'mercado', lastsDays: 7 },
  { name: 'Pasta de dente', cat: 'higiene', lastsDays: 30 },
];
