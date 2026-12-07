export interface BadgeDef {
	id: string;
	name: string;
	description: string;
	emoji: string;
	tone: string;
	xp: number;
	earned: boolean;
	progress: number;
	target: number;
	category: 'streak' | 'mastery' | 'game' | 'community';
}

export const badges: BadgeDef[] = [
	{ id: 'first-step', name: 'First Step', description: 'Complete your very first lesson.', emoji: '🌱', tone: 'bg-[#e9fbf1]', xp: 50, earned: true, progress: 0, target: 1, category: 'mastery' },
	{ id: 'streak-7', name: 'Seven Sparks', description: 'Learn 7 days in a row.', emoji: '🔥', tone: 'bg-[#fff1e6]', xp: 120, earned: true, progress: 0, target: 7, category: 'streak' },
	{ id: 'streak-30', name: 'Unstoppable', description: 'Keep a 30-day streak.', emoji: '🌋', tone: 'bg-[#fff0ee]', xp: 400, earned: false, progress: 0, target: 30, category: 'streak' },
	{ id: 'xp-1000', name: 'Thousand Club', description: 'Earn 1,000 XP.', emoji: '💎', tone: 'bg-[#eaf8ff]', xp: 200, earned: true, progress: 0, target: 1000, category: 'mastery' },
	{ id: 'quiz-ace', name: 'Quiz Ace', description: 'Score 100% in any quiz.', emoji: '🎯', tone: 'bg-[#f0edff]', xp: 150, earned: true, progress: 0, target: 1, category: 'mastery' },
	{ id: 'math-ninja', name: 'Maths Ninja', description: 'Master 10 maths skills.', emoji: '🥷', tone: 'bg-[#f2fbdf]', xp: 180, earned: false, progress: 0, target: 10, category: 'mastery' },
	{ id: 'word-wizard', name: 'Word Wizard', description: 'Learn 50 new words.', emoji: '🪄', tone: 'bg-[#fff3ec]', xp: 180, earned: false, progress: 0, target: 50, category: 'mastery' },
	{ id: 'science-spark', name: 'Science Spark', description: 'Finish a science experiment lesson.', emoji: '⚡', tone: 'bg-[#eef9ff]', xp: 160, earned: true, progress: 0, target: 1, category: 'mastery' },
	{ id: 'code-explorer', name: 'Code Explorer', description: 'Complete the Code Quest course.', emoji: '🤖', tone: 'bg-[#f3f0ff]', xp: 250, earned: false, progress: 0, target: 4, category: 'mastery' },
	{ id: 'money-mover', name: 'Money Mover', description: 'Finish Money Quest with ₦1,000 saved.', emoji: '💰', tone: 'bg-[#fff9e5]', xp: 200, earned: false, progress: 0, target: 1000, category: 'game' },
	{ id: 'arena-crown', name: 'Arena Crown', description: 'Beat Sabi Bot in Quiz Arena.', emoji: '👑', tone: 'bg-[#fff4d2]', xp: 220, earned: true, progress: 0, target: 1, category: 'game' },
	{ id: 'community-hero', name: 'Community Hero', description: 'Share a learning win with your class.', emoji: '🤝', tone: 'bg-[#e9fbf1]', xp: 150, earned: false, progress: 0, target: 1, category: 'community' }
];

export interface Quest {
	id: string;
	title: string;
	description: string;
	emoji: string;
	xp: number;
	progress: number;
	target: number;
	kind: 'daily' | 'weekly';
	link: string;
}

export const quests: Quest[] = [
	{ id: 'q1', title: 'Warm-up mission', description: 'Complete 1 lesson in any subject.', emoji: '📘', xp: 80, progress: 0, target: 1, kind: 'daily', link: '/app/subjects' },
	{ id: 'q2', title: 'Sharp shooter', description: 'Score 80% or more in a quiz.', emoji: '🎯', xp: 60, progress: 0, target: 1, kind: 'daily', link: '/app/quiz' },
	{ id: 'q3', title: 'Nebula pilot', description: 'Play one round of Number Nebula.', emoji: '🚀', xp: 50, progress: 0, target: 1, kind: 'daily', link: '/app/games/number-nebula' },
	{ id: 'q4', title: 'XP collector', description: 'Earn 150 XP today.', emoji: '⚡', xp: 40, progress: 0, target: 150, kind: 'daily', link: '/app/games' },
	{ id: 'q5', title: 'Streak keeper', description: 'Learn on 5 days this week.', emoji: '🔥', xp: 150, progress: 0, target: 5, kind: 'weekly', link: '/app' },
	{ id: 'q6', title: 'Word builder', description: 'Learn 10 new words this week.', emoji: '🪄', xp: 120, progress: 0, target: 10, kind: 'weekly', link: '/app/games/word-forge' },
	{ id: 'q7', title: 'Subject explorer', description: 'Try lessons in 3 different subjects.', emoji: '🧭', xp: 100, progress: 0, target: 3, kind: 'weekly', link: '/app/subjects' }
];

export interface LeaderRow {
	id: string;
	name: string;
	avatar: string;
	grade: string;
	xp: number;
	streak: number;
	trend: number;
	isMe?: boolean;
}

export const leaderboard: LeaderRow[] = [];

export interface TeacherStudent {
	id: string;
	name: string;
	avatar: string;
	grade: string;
	xp: number;
	lessons: number;
	accuracy: number;
	streak: number;
	lastActive: string;
	risk: 'On track' | 'Watch' | 'Needs help';
	mastery: { subject: string; value: number }[];
}

export const teacherStudents: TeacherStudent[] = [];

export interface Assignment {
	id: string;
	title: string;
	course: string;
	subject: string;
	due: string;
	submitted: number;
	total: number;
	status: 'Active' | 'Draft' | 'Closed';
	emoji: string;
}

export const assignments: Assignment[] = [];

export const classPerformance = [
	{ label: 'Mon', value: 0 }, { label: 'Tue', value: 0 }, { label: 'Wed', value: 0 },
	{ label: 'Thu', value: 0 }, { label: 'Fri', value: 0 }, { label: 'Sat', value: 0 }, { label: 'Sun', value: 0 }
];

export const subjectMastery = [
	{ subject: 'Maths', value: 0, color: '#10b981' },
	{ subject: 'English', value: 0, color: '#ff6b5e' },
	{ subject: 'Science', value: 0, color: '#59c8f5' },
	{ subject: 'Coding', value: 0, color: '#7c6cf6' },
	{ subject: 'Money', value: 0, color: '#ffc53d' },
	{ subject: 'Civics', value: 0, color: '#0d3b2a' }
];

export const weeklyXp = [
	{ label: 'Mon', value: 0 }, { label: 'Tue', value: 0 }, { label: 'Wed', value: 0 },
	{ label: 'Thu', value: 0 }, { label: 'Fri', value: 0 }, { label: 'Sat', value: 0 }, { label: 'Sun', value: 0 }
];

export const activityDays = Array.from({ length: 84 }, (_, i) => ({ day: i, value: 0 }));

export interface ResourceItem {
	id: string;
	title: string;
	type: 'Worksheet' | 'Video' | 'Practice' | 'Project' | 'Story';
	subject: string;
	subjectId: string;
	duration: string;
	level: string;
	rating: number;
	emoji: string;
	description: string;
}

export const library: ResourceItem[] = [
	{ id: 'r1', title: 'Fractions on a number line', type: 'Worksheet', subject: 'Mathematics', subjectId: 'mathematics', duration: '15 min', level: 'Primary 4–5', rating: 4.8, emoji: '🍕', description: 'A visual worksheet with 12 fraction problems and a teacher answer key.' },
	{ id: 'r2', title: 'The market story comprehension', type: 'Story', subject: 'English', subjectId: 'english', duration: '10 min', level: 'Primary 5', rating: 4.9, emoji: '📖', description: 'A short story set in Onitsha market with inference questions.' },
	{ id: 'r3', title: 'Build a balloon rocket', type: 'Project', subject: 'Science', subjectId: 'science', duration: '25 min', level: 'Age 8+', rating: 4.7, emoji: '🎈', description: 'A safe at-home forces experiment using a balloon, straw and string.' },
	{ id: 'r4', title: 'HTML in 10 minutes', type: 'Video', subject: 'Coding', subjectId: 'coding', duration: '10 min', level: 'Age 10+', rating: 4.6, emoji: '🌐', description: 'A friendly walkthrough of your first HTML page and how tags work.' },
	{ id: 'r5', title: 'Needs vs wants sorting game', type: 'Practice', subject: 'Money', subjectId: 'money', duration: '8 min', level: 'Age 9+', rating: 4.8, emoji: '🪙', description: 'Sort 20 real-life spending cards into needs and wants.' },
	{ id: 'r6', title: 'Nigeria’s national symbols', type: 'Worksheet', subject: 'Civics', subjectId: 'civics', duration: '12 min', level: 'Primary 4–6', rating: 4.7, emoji: '🇳🇬', description: 'Label the flag, coat of arms and match each symbol to its meaning.' },
	{ id: 'r7', title: 'Colour wheel challenge', type: 'Project', subject: 'Arts', subjectId: 'arts', duration: '20 min', level: 'Age 6+', rating: 4.5, emoji: '🎨', description: 'Mix primary colours to create a full secondary colour wheel.' },
	{ id: 'r8', title: 'Algebra balance puzzles', type: 'Practice', subject: 'Mathematics', subjectId: 'mathematics', duration: '15 min', level: 'JSS 1', rating: 4.8, emoji: '⚖️', description: 'Ten visual equation puzzles that make solving for x intuitive.' },
	{ id: 'r9', title: 'Online safety scenarios', type: 'Video', subject: 'Digital', subjectId: 'digital', duration: '6 min', level: 'Age 8+', rating: 4.9, emoji: '🛡️', description: 'Short role-play scenarios about privacy, strangers and reporting.' },
	{ id: 'r10', title: 'Write a 6-word story', type: 'Project', subject: 'English', subjectId: 'english', duration: '10 min', level: 'Age 9+', rating: 4.6, emoji: '✍️', description: 'A creative constraint challenge that teaches word choice and implication.' }
];

export interface NotificationItem {
	id: string;
	title: string;
	body: string;
	time: string;
	emoji: string;
	unread: boolean;
}

export const notifications: NotificationItem[] = [];

export interface ParentChild {
	id: string;
	name: string;
	avatar: string;
	grade: string;
	xp: number;
	streak: number;
	weeklyMinutes: number;
	accuracy: number;
	topSubject: string;
	needsSupport: string;
	plan: string;
}

export const parentChildren: ParentChild[] = [];

export const parentWeekly = [
	{ label: 'Mon', ada: 0, chidi: 0 },
	{ label: 'Tue', ada: 0, chidi: 0 },
	{ label: 'Wed', ada: 0, chidi: 0 },
	{ label: 'Thu', ada: 0, chidi: 0 },
	{ label: 'Fri', ada: 0, chidi: 0 },
	{ label: 'Sat', ada: 0, chidi: 0 },
	{ label: 'Sun', ada: 0, chidi: 0 }
];

export const adminMetrics = {
	mrr: 0,
	learners: 0,
	teachers: 0,
	schools: 0,
	conversion: 0,
	churn: 0,
	weeklyRevenue: [
		{ label: 'W1', value: 0 },
		{ label: 'W2', value: 0 },
		{ label: 'W3', value: 0 },
		{ label: 'W4', value: 0 }
	],
	planSplit: [
		{ label: 'Family monthly', value: 0, color: '#10b981' },
		{ label: 'School seats', value: 0, color: '#0d3b2a' },
		{ label: 'Free trial', value: 0, color: '#ffc53d' }
	],
	recentSignups: [] as { name: string; role: string; plan: string; time: string; emoji: string }[]
};

export const testimonials: { quote: string; name: string; role: string; avatar: string; stat: string }[] = [];

export const faqs = [
	{
		q: 'Is Sabify aligned to the Nigerian curriculum?',
		a: 'Yes. Core pathways are mapped to NERDC learning objectives for Primary and JSS, with WAEC/JAMB-style practice for senior learners. You can also switch to Common Core, UK National, Cambridge or IB alignment from your profile.'
	},
	{
		q: 'What does the ₦100 Day Pass include?',
		a: 'Everything — for 24 hours. Unlimited lessons, ALL 15 games, daily puzzles (Mini Sudoku, Tango, Queens, Crossclimb, Pinpoint), 3D Chess and Ludo, the AI study buddy and weekly parent reports. It locks itself when the 24 hours end; pay ₦100 again any day you want to play.'
	},
	{
		q: 'How do Sabi Keys work for families and schools?',
		a: 'Family Plus (₦5,000/month) and School plans give the owner a Sabi Key — a short code. Family members or students paste it once and they are on the plan instantly, sharing the same expiry date. When the plan expires or is cancelled, every key locks automatically.'
	},
	{
		q: 'How many students can a School plan carry?',
		a: 'School (₦10,000/month) carries up to 150 students on one plan. School XL (₦20,000/month) carries between 1 and 500 students. Seat usage is tracked live and keys stop working when the seats are full or the plan expires.'
	},
	{
		q: 'How does the 25% referral earning work?',
		a: 'Every account gets a unique E-WIN ID linked to the central E-WIN Project platform. Share your link and anyone who joins becomes your downline. Each time a downline pays — a Sabify plan or an e-book generation on the wider E-WIN platform — 25% of the naira they pay is credited to your wallet automatically, continuously. Withdraw to any Nigerian bank from ₦1,000.'
	},
	{
		q: 'Can my child use it on a phone?',
		a: 'Sabify is built mobile-first and installs like an app. Lessons and the three most popular games work offline after the first visit, so learning continues even when data runs out.'
	},
	{
		q: 'Is it safe for children?',
		a: 'Yes. There are no open chat rooms with strangers, AI conversations are filtered for age-appropriateness, and parents can set daily time limits and view activity reports. We collect the minimum data needed to personalise learning.'
	},
	{
		q: 'How do teachers use it?',
		a: 'Teachers create a class, invite learners with a join code, assign lessons or quizzes, and see mastery, accuracy and risk alerts in one dashboard. Content Studio lets them build their own quizzes and game challenges.'
	},
	{
		q: 'Can I cancel anytime?',
		a: 'Yes. The subscription renews monthly and you can cancel from Settings → Subscription. Your progress stays saved on the free plan.'
	}
];

/** Sabi Keys are shareable plan codes: the owner shares them, members paste
 *  them to join the plan, and everything locks when the plan expires. */
export const SEAT_LIMITS = { school: 150, 'school-xl': 500 } as const;

export const pricingPlans = [
	{
		id: 'sabi-day',
		name: 'Sabi Day Pass',
		price: 100,
		cadence: 'per 24 hours',
		description: 'One small payment. One full day of everything.',
		features: ['Everything in one day pass', 'Unlimited lessons & ALL 15 games', 'AI study buddy (Agnes AI)', 'Daily quizzes & exam practice', 'Daily puzzles: Sudoku, Tango, Queens, Chess, Ludo', 'Weekly parent report', 'Locked automatically after 24 hours'],
		cta: 'Pay ₦100 · play for 24 hours',
		highlight: true
	},
	{
		id: 'family-plus',
		name: 'Family Plus',
		price: 5000,
		cadence: 'per month',
		description: 'One plan for the whole household, with a shareable Sabi Key.',
		features: ['Everything in the Day Pass, all month', 'Up to 5 learner profiles', 'One Sabi Key to share — members paste it and join instantly', 'Members ride on the same expiry date', 'Parent controls & sibling leaderboards', 'Priority support'],
		cta: 'Choose Family Plus',
		highlight: false
	},
	{
		id: 'school',
		name: 'School',
		price: 10000,
		cadence: 'per school / month',
		description: 'A whole classroom of learners on one invoice.',
		features: ['Up to 150 students on one plan', 'Shareable student Sabi Keys', 'Teacher dashboard & class analytics', 'Assignments & Content Studio', 'Risk alerts & reports', 'Dedicated onboarding'],
		cta: 'Choose School · 150 students',
		highlight: false
	},
	{
		id: 'school-xl',
		name: 'School XL',
		price: 20000,
		cadence: 'per school / month',
		description: 'For big schools that want everyone in.',
		features: ['1–500 students on one plan', 'Unlimited student Sabi Keys within seats', 'Everything in School', 'Multi-class analytics & exports', 'School admin console', 'Priority onboarding & support'],
		cta: 'Choose School XL · 500 students',
		highlight: false
	}
];