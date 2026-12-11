<script lang="ts">
	import LegalPage from '$lib/components/LegalPage.svelte';
</script>

<svelte:head>
	<title>Privacy Policy · Sabify</title>
	<meta name="description" content="What Sabify collects, why we collect it, who processes it, and the choices available to learners, parents and schools." />
</svelte:head>

<LegalPage
	title="Privacy Policy"
	summary="This policy explains what we collect, why we need it, and the control you have over a learner's information. We collect the minimum needed to run the learning experience."
	updated="22 November 2026"
>
	<h2>1. Information we collect</h2>
	<ul>
		<li><strong>Account details:</strong> name, email address, role (learner, teacher or parent), grade, and an optional profile (age, curriculum, city, interests, learning style, avatar emoji).</li>
		<li><strong>Sign-in data:</strong> a salted PBKDF2 hash of your password — never the password itself — or the provider identifier returned by Google or GitHub, plus session records used to keep you signed in and to revoke access.</li>
		<li><strong>Learning data:</strong> lessons completed, quiz and game scores, XP, streaks, badges and progress. This is stored in your browser and, where cloud sync is enabled, linked to your account.</li>
		<li><strong>Plan data:</strong> your plan, expiry date, Sabi Key membership and billing history. Card details are handled by the payment provider and never reach our servers.</li>
		<li><strong>Technical data:</strong> the minimum needed to serve and secure the site, such as request time, route and error information in hosting logs.</li>
	</ul>

	<h2>2. Why we use it</h2>
	<ul>
		<li>To create and secure your account, sign you in, and let you reset your password.</li>
		<li>To deliver lessons, games, reports and the AI study buddy, and to remember progress across devices.</li>
		<li>To operate plans, seats and payments, and to show teachers and guardians the learners connected to them.</li>
		<li>To prevent abuse, rate-limit sign-in attempts and investigate security incidents.</li>
		<li>To send service messages, such as a password-reset code. We do not send advertising to children.</li>
	</ul>

	<h2>3. Cookies and local storage</h2>
	<p>We use a signed, HttpOnly session cookie to keep you signed in, and a short-lived state cookie during Google or GitHub sign-in. Your browser also stores your theme, cached display details and learning progress in local storage. Clearing site data signs you out and removes unsynced progress.</p>

	<h2>4. Who processes data</h2>
	<ul>
		<li><strong>Cloudflare</strong> hosts the site and stores accounts and sessions in its KV service.</li>
		<li><strong>Convex</strong> provides the cloud database for learning data when cloud sync is enabled.</li>
		<li><strong>Google and GitHub</strong> handle sign-in only when you choose those buttons.</li>
		<li><strong>Resend</strong> delivers password-reset email when that service is configured.</li>
		<li><strong>Flutterwave, Korapay and OPay</strong> process wallet top-ups on the central E-WIN Hub; Sabify plans are deducted from your hub wallet balance.</li>
		<li><strong>Agnes AI and Cloudflare Workers AI</strong> generate tutor responses. Prompts are sent without your email address or password.</li>
	</ul>
	<p>We do not sell personal data. We disclose it only to these processors, to a school that administers your seat, or where the law requires it.</p>

	<h2>5. Children's privacy</h2>
	<p>Sabify is built for learners, including children. A learner under 18 needs a parent or guardian to accept the terms and consent to this policy at sign-up. We ask for a year of birth or age band only to adapt content, not to build an advertising profile. A guardian can ask to review, correct or delete a child's data by emailing us from the address on the account.</p>

	<h2>6. How long we keep it</h2>
	<ul>
		<li>Account and learning records: while the account is active, then deleted within 30 days of a verified deletion request.</li>
		<li>Sessions: up to 7 days, or sooner when you sign out or change your password.</li>
		<li>Password-reset codes: 15 minutes.</li>
		<li>Billing records: as long as tax and accounting rules require.</li>
		<li>Hosting logs: a short operational window, then deleted or aggregated.</li>
	</ul>

	<h2>7. Your choices and rights</h2>
	<p>You can access and correct your details in your profile, change your password, and ask us to delete your account. Under the Nigeria Data Protection Act you may also request a copy of your data, object to certain processing, or complain to the Nigeria Data Protection Commission. Email <a href="mailto:support@sabify.ewinproject.org">support@sabify.ewinproject.org</a> and we will respond within 30 days.</p>

	<h2>8. Security</h2>
	<p>Passwords are hashed with PBKDF2-SHA256 and a per-account salt. Sessions are signed, HttpOnly and revocable server-side. Sign-in and reset endpoints are rate-limited. No service can promise perfect security, so please use a strong, unique password and tell us immediately if you suspect a problem.</p>

	<h2>9. Changes and contact</h2>
	<p>If this policy changes materially we will announce it in the app before the change takes effect. The date at the top shows the current version. Controller contact: <a href="mailto:support@sabify.ewinproject.org">support@sabify.ewinproject.org</a>.</p>
</LegalPage>
