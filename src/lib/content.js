// Lesson content for the four core ALS subjects. Supplementary only — does not replace DepEd modules.
// Each lesson: plain-language explanation, worked example, and "how to answer module tasks" guidance.
// Each practice question has an explanation (immediate feedback, Bandura / self-efficacy).

export const SUBJECTS = [
  { id: 'english', name: 'English', icon: '📖', color: '#2563eb' },
  { id: 'math', name: 'Mathematics', icon: '🔢', color: '#059669' },
  { id: 'science', name: 'Science', icon: '🔬', color: '#d97706' },
  { id: 'filipino', name: 'Filipino', icon: '🇵🇭', color: '#dc2626' },
];

export const LESSONS = [
  // ---------------- ENGLISH ----------------
  {
    id: 'eng-1', subject: 'english', level: 'Beginner', title: 'Finding the Main Idea',
    summary: 'Learn how to tell what a paragraph is mostly about.',
    body: [
      'The main idea is the most important point the writer wants you to understand. Every other sentence in the paragraph supports it.',
      'Step 1: Read the whole paragraph slowly. Step 2: Ask yourself, "Who or what is this about?" Step 3: Ask, "What is the writer saying about it?" Step 4: Look at the first and last sentences — the main idea is often there.',
    ],
    example: 'Paragraph: "Many farmers wake up before sunrise. They plant, water, and harvest crops all day. Farming is hard work, but it feeds our whole community." → Main idea: Farming is hard but important work.',
    howToAnswer: 'When a module asks "What is the main idea?", do not copy one detail. Write one sentence that covers ALL the sentences in the paragraph.',
  },
  {
    id: 'eng-2', subject: 'english', level: 'Beginner', title: 'Nouns, Verbs and Adjectives',
    summary: 'The three building blocks of an English sentence.',
    body: [
      'A noun names a person, place, thing, or idea (teacher, Manila, book, honesty). A verb shows action or being (run, write, is). An adjective describes a noun (tall, red, three).',
      'To find the verb, ask "What is happening?" To find the noun, ask "Who or what?" To find the adjective, ask "What kind? Which one? How many?"',
    ],
    example: '"The young farmer plants rice." → Nouns: farmer, rice. Verb: plants. Adjective: young.',
    howToAnswer: 'In identification tasks, write the exact word from the sentence. Check each answer by asking the question for that word type.',
  },
  {
    id: 'eng-3', subject: 'english', level: 'Intermediate', title: 'Subject–Verb Agreement',
    summary: 'Make your subject and verb match in number.',
    body: [
      'A singular subject takes a singular verb. A plural subject takes a plural verb. In the present tense, singular verbs usually end in -s.',
      'Ignore words that come between the subject and verb. "The box of apples is heavy" — the subject is "box", not "apples".',
    ],
    example: 'The student studies. The students study. The list of names is long.',
    howToAnswer: 'Cross out any phrase between the subject and verb, find the real subject, then choose the verb that matches.',
  },
  // ---------------- MATH ----------------
  {
    id: 'math-1', subject: 'math', level: 'Beginner', title: 'Fractions: Adding and Subtracting',
    summary: 'Combine fractions step by step.',
    body: [
      'The bottom number (denominator) tells how many equal parts make a whole. The top number (numerator) tells how many parts you have.',
      'If the denominators are the same, add or subtract the numerators only. If they are different, first change them to the same denominator (find the least common multiple).',
    ],
    example: '1/4 + 2/4 = 3/4.   1/2 + 1/3 → change to sixths: 3/6 + 2/6 = 5/6.',
    howToAnswer: 'Show every step in your module: (1) find a common denominator, (2) rewrite each fraction, (3) add or subtract the tops, (4) simplify.',
  },
  {
    id: 'math-2', subject: 'math', level: 'Beginner', title: 'Percent, Discount and Interest',
    summary: 'Solve everyday money problems.',
    body: [
      'Percent means "per hundred". To find a percent of a number, change the percent to a decimal and multiply. 20% = 0.20.',
      'Discount = original price × discount rate. Sale price = original price − discount. Simple interest = principal × rate × time.',
    ],
    example: 'A bag costs ₱500 with 20% off. Discount = 500 × 0.20 = ₱100. Sale price = ₱400.',
    howToAnswer: 'Write the formula first, replace the letters with numbers, solve, and label your answer with the unit (₱, %, years).',
  },
  {
    id: 'math-3', subject: 'math', level: 'Intermediate', title: 'Solving One-Step Equations',
    summary: 'Find the unknown number.',
    body: [
      'An equation is a balance. Whatever you do to one side, do the same to the other side. Use the opposite operation: undo addition with subtraction, undo multiplication with division.',
    ],
    example: 'x + 7 = 15 → subtract 7 from both sides → x = 8. 3x = 12 → divide both sides by 3 → x = 4.',
    howToAnswer: 'Always check by putting your answer back in the original equation.',
  },
  // ---------------- SCIENCE ----------------
  {
    id: 'sci-1', subject: 'science', level: 'Beginner', title: 'Parts of a Plant and Photosynthesis',
    summary: 'How plants make their own food.',
    body: [
      'Roots take in water and minerals. The stem carries them up. Leaves make food through photosynthesis.',
      'Photosynthesis: plants use sunlight, water, and carbon dioxide to make sugar (food) and release oxygen.',
    ],
    example: 'Water + Carbon dioxide + Sunlight → Sugar + Oxygen.',
    howToAnswer: 'When a module asks about a process, list the inputs (what goes in) and the outputs (what comes out), then name where it happens.',
  },
  {
    id: 'sci-2', subject: 'science', level: 'Beginner', title: 'States of Matter',
    summary: 'Solid, liquid and gas — and how they change.',
    body: [
      'Solids keep their shape and volume. Liquids keep their volume but take the shape of the container. Gases spread out to fill any container.',
      'Heating melts a solid into a liquid and boils a liquid into a gas. Cooling condenses a gas into a liquid and freezes a liquid into a solid.',
    ],
    example: 'Ice (solid) melts into water (liquid); water boils into steam (gas).',
    howToAnswer: 'Name the change and the direction of heat: adding heat → melting/boiling; removing heat → condensing/freezing.',
  },
  {
    id: 'sci-3', subject: 'science', level: 'Intermediate', title: 'The Water Cycle',
    summary: 'How water moves around the Earth.',
    body: [
      'Evaporation: the sun heats water and it rises as vapor. Condensation: vapor cools and forms clouds. Precipitation: water falls as rain. Collection: water gathers in rivers, seas, and the ground.',
    ],
    example: 'Sea water evaporates → clouds form → rain falls on mountains → rivers carry it back to the sea.',
    howToAnswer: 'Write the stages in order and use the key words: evaporation, condensation, precipitation, collection.',
  },
  // ---------------- FILIPINO ----------------
  {
    id: 'fil-1', subject: 'filipino', level: 'Beginner', title: 'Pangngalan, Pandiwa at Pang-uri',
    summary: 'Ang tatlong pangunahing bahagi ng pananalita.',
    body: [
      'Ang pangngalan ay ngalan ng tao, hayop, bagay, lugar, o pangyayari (guro, aso, libro, Maynila). Ang pandiwa ay salitang kilos (kumain, tumakbo). Ang pang-uri ay naglalarawan sa pangngalan (maganda, mabilis).',
    ],
    example: '"Ang masipag na magsasaka ay nagtanim ng palay." → Pangngalan: magsasaka, palay. Pandiwa: nagtanim. Pang-uri: masipag.',
    howToAnswer: 'Itanong: Sino/Ano? (pangngalan) · Ano ang ginagawa? (pandiwa) · Anong uri? (pang-uri).',
  },
  {
    id: 'fil-2', subject: 'filipino', level: 'Beginner', title: 'Paghahanap ng Pangunahing Kaisipan',
    summary: 'Alamin ang pinakamahalagang ideya ng talata.',
    body: [
      'Ang pangunahing kaisipan ay ang pinakamahalagang mensahe ng talata. Ang ibang pangungusap ay sumusuporta rito.',
      'Basahin ang buong talata, itanong kung ano ang paksa, at kung ano ang sinasabi tungkol dito.',
    ],
    example: '"Maaga gumigising ang mga magsasaka. Nagtatanim sila at nag-aani buong araw. Mahirap ang pagsasaka ngunit nagpapakain ito sa bayan." → Pangunahing kaisipan: Mahalaga ang pagsasaka kahit mahirap.',
    howToAnswer: 'Sumulat ng isang buong pangungusap na sumasaklaw sa lahat ng detalye; huwag kopyahin ang isang detalye lamang.',
  },
  {
    id: 'fil-3', subject: 'filipino', level: 'Intermediate', title: 'Pang-ugnay: At, Ngunit, Dahil',
    summary: 'Pagdugtong ng mga ideya sa pangungusap.',
    body: [
      'Ang "at" ay nagdurugtong ng magkatulad na ideya. Ang "ngunit/pero" ay nagpapakita ng pagtutol. Ang "dahil/sapagkat" ay nagbibigay ng dahilan.',
    ],
    example: 'Nag-aral siya at nagtrabaho. Gusto niyang magpahinga ngunit may gawain pa. Pagod siya dahil maghapon siyang nagtrabaho.',
    howToAnswer: 'Tukuyin muna ang ugnayan ng dalawang ideya (dagdag, tutol, o dahilan) bago pumili ng pang-ugnay.',
  },
];

// Practice questions ("integrated tests") with immediate answer guidance.
export const QUESTIONS = [
  // English
  { id: 'q-eng-1', lessonId: 'eng-1', subject: 'english', q: 'Which is the best main idea of: "Many farmers wake up before sunrise. They plant, water and harvest crops all day. Farming is hard work, but it feeds our community."?', options: ['Farmers wake up early.', 'Farming is hard but important work.', 'Crops need water.', 'Communities are large.'], answer: 1, why: 'The main idea covers every sentence. "Wake up early" and "water crops" are only details.' },
  { id: 'q-eng-2', lessonId: 'eng-2', subject: 'english', q: 'Choose the verb: "The young farmer plants rice."', options: ['young', 'farmer', 'plants', 'rice'], answer: 2, why: '"Plants" shows the action. Ask: What is happening? → plants.' },
  { id: 'q-eng-3', lessonId: 'eng-3', subject: 'english', q: 'Choose the correct sentence.', options: ['The box of apples are heavy.', 'The box of apples is heavy.', 'The boxes of apples is heavy.', 'The box of apples were heavy.'], answer: 1, why: 'The subject is "box" (singular), not "apples", so the singular verb "is" is correct.' },
  { id: 'q-eng-4', lessonId: 'eng-2', subject: 'english', q: 'Which word is an adjective? "She wore a red dress."', options: ['She', 'wore', 'red', 'dress'], answer: 2, why: '"Red" describes the noun "dress" (what kind?).' },
  // Math
  { id: 'q-math-1', lessonId: 'math-1', subject: 'math', q: '1/4 + 2/4 = ?', options: ['3/8', '3/4', '2/8', '1/2'], answer: 1, why: 'Same denominator: add the numerators (1+2=3) and keep the denominator 4 → 3/4.' },
  { id: 'q-math-2', lessonId: 'math-2', subject: 'math', q: 'A bag costs ₱500 with a 20% discount. What is the sale price?', options: ['₱100', '₱400', '₱480', '₱520'], answer: 1, why: 'Discount = 500 × 0.20 = ₱100. Sale price = 500 − 100 = ₱400.' },
  { id: 'q-math-3', lessonId: 'math-3', subject: 'math', q: 'Solve: x + 7 = 15', options: ['x = 7', 'x = 8', 'x = 22', 'x = 9'], answer: 1, why: 'Subtract 7 from both sides: 15 − 7 = 8.' },
  { id: 'q-math-4', lessonId: 'math-1', subject: 'math', q: '1/2 + 1/3 = ?', options: ['2/5', '1/6', '5/6', '2/6'], answer: 2, why: 'Change to sixths: 3/6 + 2/6 = 5/6.' },
  // Science
  { id: 'q-sci-1', lessonId: 'sci-1', subject: 'science', q: 'Which part of the plant makes food?', options: ['Roots', 'Stem', 'Leaves', 'Soil'], answer: 2, why: 'Leaves carry out photosynthesis, using sunlight, water and carbon dioxide.' },
  { id: 'q-sci-2', lessonId: 'sci-2', subject: 'science', q: 'What happens when ice is heated?', options: ['It freezes', 'It melts', 'It condenses', 'It disappears'], answer: 1, why: 'Adding heat to a solid melts it into a liquid.' },
  { id: 'q-sci-3', lessonId: 'sci-3', subject: 'science', q: 'Which stage forms clouds?', options: ['Evaporation', 'Condensation', 'Precipitation', 'Collection'], answer: 1, why: 'Condensation: water vapor cools and turns into tiny droplets that form clouds.' },
  { id: 'q-sci-4', lessonId: 'sci-1', subject: 'science', q: 'Which gas do plants release during photosynthesis?', options: ['Carbon dioxide', 'Nitrogen', 'Oxygen', 'Hydrogen'], answer: 2, why: 'Plants take in carbon dioxide and release oxygen.' },
  // Filipino
  { id: 'q-fil-1', lessonId: 'fil-1', subject: 'filipino', q: 'Piliin ang pandiwa: "Ang magsasaka ay nagtanim ng palay."', options: ['magsasaka', 'nagtanim', 'palay', 'ang'], answer: 1, why: 'Ang "nagtanim" ay salitang kilos.' },
  { id: 'q-fil-2', lessonId: 'fil-1', subject: 'filipino', q: 'Alin ang pang-uri? "Maganda ang bulaklak."', options: ['Maganda', 'ang', 'bulaklak', 'wala'], answer: 0, why: 'Ang "maganda" ay naglalarawan sa bulaklak.' },
  { id: 'q-fil-3', lessonId: 'fil-3', subject: 'filipino', q: 'Punan: "Pagod siya ____ maghapon siyang nagtrabaho."', options: ['ngunit', 'at', 'dahil', 'kaya'], answer: 2, why: 'Ang "dahil" ay nagbibigay ng dahilan.' },
  { id: 'q-fil-4', lessonId: 'fil-2', subject: 'filipino', q: 'Ano ang pangunahing kaisipan ng talata tungkol sa mga magsasaka?', options: ['Maaga silang gumigising.', 'Mahalaga ang pagsasaka kahit mahirap.', 'Marami ang palay.', 'Malayo ang bukid.'], answer: 1, why: 'Sinasaklaw nito ang lahat ng pangungusap sa talata.' },
];

// Perception survey items (Chapter 3: Likert scale, two parts)
export const SURVEY_ITEMS = [
  // Part 1: technical usability and cross-device accessibility
  { id: 's1', part: 'Functionality & Cross-Device Accessibility', text: 'The Review Hub works well on the device I used (phone, tablet, or computer).' },
  { id: 's2', part: 'Functionality & Cross-Device Accessibility', text: 'The pages load and respond quickly.' },
  { id: 's3', part: 'Functionality & Cross-Device Accessibility', text: 'The text and buttons are easy to read and tap on my screen.' },
  { id: 's4', part: 'Functionality & Cross-Device Accessibility', text: 'I can find the lessons I need without help.' },
  // Safety and accessibility
  { id: 's5', part: 'Accessibility & Safety', text: 'I feel safe and comfortable studying in the Review Hub.' },
  { id: 's6', part: 'Accessibility & Safety', text: 'I can study at any time that fits my schedule.' },
  { id: 's7', part: 'Accessibility & Safety', text: 'I do not feel pressured or judged while using the Review Hub.' },
  // Clarity, accuracy, relevance
  { id: 's8', part: 'Clarity, Accuracy & Relevance', text: 'The lesson explanations are clear and easy to understand.' },
  { id: 's9', part: 'Clarity, Accuracy & Relevance', text: 'The answer guidance helps me understand how to answer module tasks.' },
  { id: 's10', part: 'Clarity, Accuracy & Relevance', text: 'The content matches what I need for my ALS modules and the A&E Exam.' },
  // Effectiveness / readiness (self-reported engagement & preparedness)
  { id: 's11', part: 'Readiness & Confidence', text: 'I feel more confident in answering questions in English, Math, Science and Filipino.' },
  { id: 's12', part: 'Readiness & Confidence', text: 'I feel more prepared for the A&E Examination.' },
  { id: 's13', part: 'Readiness & Confidence', text: 'I feel more ready for Senior High School.' },
];

export const FEATURES = [
  { id: 'lessons', label: 'Lesson explanations' },
  { id: 'practice', label: 'Practice exercises' },
  { id: 'guidance', label: 'Answer guidance' },
];

export const THEMES = ['Content relevance', 'User safety', 'Ease of use / cross-device', 'Confidence & motivation', 'Barriers / suggestions', 'Other'];
