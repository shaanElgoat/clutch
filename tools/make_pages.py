# Builds the static guide pages (plain HTML that anyone, and Google, can read without running the game).
# Edit the PAGES below, then run:  python tools/make_pages.py
# Ads: only these content pages load the AdSense script. The game itself (index.html) never does.
import os, html
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SITE = 'https://clutchgame.app'
CLIENT = 'ca-pub-9444873763818491'
UPDATED = '2026-12-06'

NAV = [('guides', 'Guides'), ('how-to-play', 'How to play'), ('ratings-update-december-2026', 'Ratings'), ('faq', 'FAQ')]
ALL = [  # (slug, title for lists, one-line summary)
    ('how-to-play', 'How to play CLUTCH', 'Spin a team, draft 12 players, then watch your season play out live.'),
    ('game-modes', 'Every game mode explained', 'Season, Daily Draft, Gameday, Draft Duel, Salary Cap and the daily puzzles.'),
    ('positions', 'Positions and out-of-position ratings', 'Who can play where, and how many rating points it costs.'),
    ('clutch-calls', 'Clutch Calls: every play and when to call it', 'The 2:00 decision that wins or loses close games.'),
    ('rivals', 'Rivals: divisions, promotions and rewards', 'How to climb from Division 10 to the Hall of Fame.'),
    ('packs', 'Card packs, coins and card levels', 'What each pack costs, what is inside, and how duplicates work.'),
    ('ratings-update-december-2026', 'December 2026 ratings update', '37 players moved and 7 new cards. The biggest risers and fallers.'),
    ('whats-new', "What's new in CLUTCH", 'Every update to the game, newest first.'),
    ('faq', 'Frequently asked questions', 'Saving, accounts, offline play, fairness and more.'),
    ('about', 'About CLUTCH', 'Who makes the game and why.'),
]
TITLE = {s: t for s, t, _ in ALL}

CSS = """
:root{--ink:#0b1020;--ink2:#3a4560;--mute:#6b7590;--line:#e3e7f0;--brand:#2f5ef0;--sun:#ffb81c;--bg:#f6f8fc}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.65 'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
a{color:var(--brand);font-weight:600}
.top{background:#fff;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:5}
.top .in{max-width:860px;margin:0 auto;padding:10px 16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.logo{display:flex;align-items:center;gap:8px;text-decoration:none;color:var(--ink);font-weight:800;font-size:20px;letter-spacing:-.03em}
.logo img{width:30px;height:30px;border-radius:9px}
.top nav{display:flex;gap:14px;flex:1;flex-wrap:wrap}.top nav a{color:var(--ink2);text-decoration:none;font-size:15px}
.play{background:var(--brand);color:#fff!important;text-decoration:none;padding:8px 16px;border-radius:999px;font-weight:800;font-size:15px;box-shadow:0 3px 0 #1f3fb0}
main{max-width:860px;margin:0 auto;padding:22px 16px 40px}
h1{font-size:clamp(28px,6vw,40px);line-height:1.15;letter-spacing:-.03em;margin:8px 0 6px}
h2{font-size:23px;letter-spacing:-.02em;margin:34px 0 8px}h3{font-size:18px;margin:22px 0 4px}
p,li{color:var(--ink2)}.lede{font-size:19px;color:var(--ink)}.meta{color:var(--mute);font-size:14px;font-weight:600}
.card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:6px 20px 12px;margin:18px 0}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;border:1px solid var(--line);font-size:15px;margin:12px 0}
th,td{padding:9px 12px;border-bottom:1px solid var(--line);text-align:left}th{background:#eef2fb;color:var(--ink);font-size:13px;text-transform:uppercase;letter-spacing:.04em}
td.up{color:#0f9d58;font-weight:800}td.down{color:#d93025;font-weight:800}
.tip{background:#fff7e0;border:1px solid #ffe3a3;border-radius:14px;padding:10px 16px;margin:16px 0}.tip p{margin:4px 0;color:#5a4300}
.list{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));margin:14px 0}
.list a{display:block;background:#fff;border:1px solid var(--line);border-radius:16px;padding:14px 16px;text-decoration:none}
.list a b{display:block;color:var(--ink);font-size:17px}.list a span{color:var(--mute);font-weight:500;font-size:15px}
.cta{background:linear-gradient(135deg,#3466ff,#2a3bc4);color:#fff;border-radius:22px;padding:22px;margin:30px 0;text-align:center}
.cta p{color:#e6ebff;margin:4px 0 14px}.cta a{background:#ffc531;color:#0b1020;text-decoration:none;padding:12px 26px;border-radius:999px;font-weight:800;display:inline-block;box-shadow:0 4px 0 #c78f00}
footer{border-top:1px solid var(--line);background:#fff}footer .in{max-width:860px;margin:0 auto;padding:20px 16px 34px;font-size:14px;color:var(--mute)}
footer a{color:var(--ink2);margin-right:14px;display:inline-block;margin-bottom:6px}
.tw{overflow-x:auto;margin:12px 0}.tw table{margin:0;min-width:520px}
@media(max-width:640px){.top{position:static}.top nav{order:3;flex-basis:100%;flex-wrap:nowrap;overflow-x:auto;gap:16px;padding-bottom:2px}.logo{flex:1}
body{font-size:16px}th,td{padding:8px 8px}h2{font-size:21px}}
"""

def page(slug, title, desc, body, kind='article'):
    nav = ''.join(f'<a href="/{s}">{html.escape(t)}</a>' for s, t in NAV)
    foot = ''.join(f'<a href="/{s}">{html.escape(TITLE[s])}</a>' for s, _, _ in ALL) + '<a href="/privacy.html">Privacy policy</a>'
    others = [x for x in ALL if x[0] != slug][:4]
    related = '' if slug == 'guides' else '<h2>More guides</h2><div class="list">' + ''.join(
        f'<a href="/{s}"><b>{html.escape(t)}</b><span>{html.escape(d)}</span></a>' for s, t, d in others) + '</div>'
    body = body.replace('<table>', '<div class="tw"><table>').replace('</table>', '</table></div>')
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)} · CLUTCH</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="canonical" href="{SITE}/{slug}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:type" content="{kind}">
<meta property="og:image" content="{SITE}/icons/icon-512.png">
<meta name="google-adsense-account" content="{CLIENT}">
<link rel="icon" href="/icons/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={CLIENT}" crossorigin="anonymous"></script>
<style>{CSS}</style>
</head>
<body>
<header class="top"><div class="in"><a class="logo" href="/guides"><img src="/icons/icon-192.png" alt="">CLUTCH</a><nav>{nav}</nav><a class="play" href="/">Play free</a></div></header>
<main>
{body}
<div class="cta"><h2 style="color:#fff;margin:0">Ready to draft?</h2><p>CLUTCH is free and runs in your browser. No download needed.</p><a href="/">Play CLUTCH</a></div>
{related}
</main>
<footer><div class="in"><div>{foot}</div><p>CLUTCH is an independent fan-made football game. It is not affiliated with or endorsed by the NFL, the NFLPA or any team. Player ratings are the game's own opinion.</p><p>© 2026 CLUTCH · clutchgame.app</p></div></footer>
</body>
</html>
"""

def head(title, lede, date=UPDATED):
    return f'<p class="meta">Guide · updated {date}</p><h1>{html.escape(title)}</h1><p class="lede">{lede}</p>'

P = {}

# ---------------------------------------------------------------------------------------------- how to play
P['how-to-play'] = ('How to play CLUTCH: the complete beginner guide',
 'Learn how CLUTCH works: spin an NFL team, draft a 12-man squad, play a 17-game season live and make the Clutch Call at 2:00.',
 head('How to play CLUTCH', 'CLUTCH is a football draft game. You build a team one spin at a time, then watch it play a full season live. Here is everything you need to know for your first season.') + """
<h2>1. Spin a team</h2>
<p>Every pick starts with a spin of the wheel. It lands on one of the 32 NFL teams, and you draft one player from that team's 2026 roster. Every team has the same chance to come up, so a great draft is part luck and part judgment. You get one re-spin per season. Save it for a spin that leaves you with nothing useful.</p>
<h2>2. Draft 12 players</h2>
<p>Your lineup has 12 spots: a quarterback, a running back, two wide receivers, a tight end, an offensive lineman, a defensive lineman, a linebacker, a cornerback, a safety, a kicker and a head coach. Tap a player and the field lights up every spot he can play. The best spot is marked, and the number on each spot is the rating he would play at there.</p>
<p>Players can fill some spots outside their natural position, but they lose rating points when they do. A wide receiver can play tight end for a 5-point drop, for example. Our <a href="/positions">positions guide</a> lists every allowed move and its cost.</p>
<div class="tip"><p><b>Tip:</b> The quarterback carries the most weight on offense, and the defensive line carries the most on defense. If a spin offers an elite QB or pass rusher, it is usually right to take him.</p></div>
<h2>3. Play the season</h2>
<p>Once your 12 are set, your team plays a 17-game schedule. Every game is played live: the clock runs, the score ticks up and the play-by-play scrolls by. You can watch at 1x, 2x or 4x speed, or skip to the final score.</p>
<p>The top seven teams make the playoffs, and the number one seed gets a bye. Win three or four playoff games and you win the Super Bowl ring.</p>
<h2>4. Make the Clutch Call</h2>
<p>When a big game is within one score at the two-minute warning, the game stops and hands you the decision. If you are behind or tied, you pick the offensive play. If you are ahead, you pick the defense. Each option shows how your players match up, so the right call changes from game to game. The <a href="/clutch-calls">Clutch Calls guide</a> covers every play.</p>
<h2>5. Earn coins, open packs, build your club</h2>
<p>Seasons, puzzles and Rivals games pay coins and XP. Coins buy card packs, and cards are what you use to build your own permanent team in My Club. That team then climbs the Rivals ladder against other clubs. See <a href="/packs">packs and coins</a> and <a href="/rivals">Rivals</a> for the details.</p>
<h2>How good is a good draft?</h2>
<p>A solid draft usually wins around 10 or 11 games and makes the playoffs most of the time. Winning the ring is much harder: only about one season in twenty ends with a Super Bowl. Going a perfect 17-0 is extremely rare, which is exactly why it is the goal on the home screen.</p>
<h2>Saving your progress</h2>
<p>Everything saves on your device automatically, including a season in progress. Close the game in the middle of week 9 and a Continue card will be waiting when you come back. Make a free account if you want to play on more than one phone.</p>
""")

# ---------------------------------------------------------------------------------------------- modes
P['game-modes'] = ('Every CLUTCH game mode explained',
 'A guide to every mode in CLUTCH: Season, Daily Draft, Gameday, Draft Duel, Salary Cap, Kick It and the daily football puzzles.',
 head('Every game mode explained', 'CLUTCH started as a single draft game and grew into a full collection of football modes. Here is what each one is and who it is for.') + """
<h2>Season</h2>
<p>The main event. Spin, draft 12 players from current rosters, then play a 17-game season and the playoffs live. Optional modifiers make it harder: <b>Blind draft</b> hides every rating so you draft on football knowledge alone, and <b>Shot clock</b> gives you eight seconds per pick before the game picks for you.</p>
<h2>Daily Draft</h2>
<p>Everyone in the world gets the same spins on the same day, and you get one attempt. When you finish you get a shareable result card and see where you rank. Playing every day builds your streak.</p>
<h2>Gameday</h2>
<p>Instead of watching, you call every play of a full game. On offense you choose runs, quick passes, deep shots, play-action, field goals and punts. On defense you choose a scheme for every opponent drive. Defenses have tendencies you can learn to read, and after each snap the game shows what the defense was in. Opponents come in Rookie, Pro and Legend difficulty.</p>
<h2>Draft Duel</h2>
<p>You and a computer general manager steal-draft from the same spins: whatever one of you takes, the other cannot. Then the two teams play a best-of-three series. The computer comes in three strengths, from Rookie up to The Shark.</p>
<h2>Salary Cap</h2>
<p>You get a fixed budget to fill 12 spots. Each spot offers a star, a solid starter and a bargain, and you have two re-rolls. Spend big on the positions that matter most, then take your team through a four-round knockout playoff.</p>
<h2>Play with friends</h2>
<p>Open an online room and share the code. Two to four phones draft at the same time, then play a season against each other. A Tournament lets up to eight friends draft at once and then play a bracket of live games. You can also pass one phone around in Party mode.</p>
<h2>The daily puzzles</h2>
<h3>The Grid</h3>
<p>A three-by-three board. Each row is a team and each column is a category, such as a decade, a position or a 90+ rating. Name a player who fits both. You have nine guesses.</p>
<h3>Who's That?</h3>
<p>A mystery player puzzle. Each guess tells you whether the team, decade, position and rating match, are close, or point higher or lower. You have eight guesses.</p>
<h3>Connections</h3>
<p>Sixteen players hide four groups of four. Find what links each group before you run out of mistakes.</p>
<h3>2-Minute Drill</h3>
<p>You are down by three to seven points with two minutes left and no timeouts. Call the plays and win it. Everyone gets the same team and situation each day.</p>
<h2>Arcade games</h2>
<p><b>Kick It</b> is a field-goal game: lock your aim, then your power, and adjust for the wind. Every make moves you back five yards, and three misses ends the run. <b>Who's Better?</b> shows two players and a real career stat each round, and you pick who has more before the timer runs out.</p>
<h2>My Club and Rivals</h2>
<p>Your permanent team, built only from cards you own. It plays in the Rivals ladder, which has its own <a href="/rivals">full guide</a>.</p>
""")

# ---------------------------------------------------------------------------------------------- positions
FIT = {'QB': {'QB': 0}, 'RB': {'RB': 0, 'WR': 8, 'TE': 10}, 'WR': {'WR': 0, 'TE': 5, 'RB': 6}, 'TE': {'TE': 0, 'WR': 5, 'OL': 8},
       'OL': {'OL': 0, 'DL': 10}, 'DL': {'DL': 0, 'LB': 5, 'OL': 10}, 'LB': {'LB': 0, 'DL': 5, 'S': 6}, 'CB': {'CB': 0, 'S': 4},
       'S': {'S': 0, 'CB': 4, 'LB': 7}, 'K': {'K': 0}, 'HC': {'HC': 0}}
NAMES = {'QB': 'Quarterback', 'RB': 'Running back', 'WR': 'Wide receiver', 'TE': 'Tight end', 'OL': 'Offensive line', 'DL': 'Defensive line',
         'LB': 'Linebacker', 'CB': 'Cornerback', 'S': 'Safety', 'K': 'Kicker', 'HC': 'Head coach'}
rows = ''.join(f"<tr><td><b>{NAMES[slot]}</b></td><td>{', '.join(f'{NAMES[p]} (−{v})' for p, v in sorted(m.items(), key=lambda x: x[1]) if v) or 'Nobody else'}</td></tr>" for slot, m in FIT.items())
P['positions'] = ('Positions and out-of-position ratings in CLUTCH',
 'Which players can play which positions in CLUTCH, how many rating points each move costs, and how much each position matters.',
 head('Positions and out-of-position ratings', 'In CLUTCH a player can sometimes fill a spot outside his natural position. It costs him rating points, and knowing those costs is one of the biggest edges in the draft.') + f"""
<h2>The lineup</h2>
<p>Every team in CLUTCH has 12 spots: QB, RB, two WRs, TE and OL on offense; DL, LB, CB and S on defense; plus a kicker and a head coach.</p>
<h2>Who can play where</h2>
<p>The table shows, for each spot, which other positions can fill it and how many rating points the player loses there. A position that is not listed cannot play that spot at all.</p>
<table><tr><th>Spot</th><th>Who else can play it (rating change)</th></tr>{rows}</table>
<p>So a 90-rated wide receiver playing tight end plays at 85, and a 90-rated running back forced to wide receiver plays at 82. When you tap a player during the draft, every spot he can fill shows the rating he would play at there, and the best spot is highlighted.</p>
<h2>Which positions matter most</h2>
<p>Positions are not equal. On offense the quarterback has the biggest effect on your rating, followed by the offensive line, the wide receivers, the running back and the tight end. On defense the defensive line matters most, then the linebacker and cornerback, then the safety. The head coach and kicker matter most in close games, especially at the Clutch Call.</p>
<div class="tip"><p><b>Draft tip:</b> If a spin gives you a great player at a position you have already filled, check whether he can slide to an open spot. A 95-rated linebacker playing defensive line at 90 is often better than the 84 you would otherwise end up with.</p></div>
<h2>Out of position in the Clutch Call</h2>
<p>Clutch Call odds use the ratings your players actually play at. A safety filling in at linebacker brings his lowered rating to a "Spy the QB" call, so lineups built entirely from natural positions have a small edge in close games.</p>
""")

# ---------------------------------------------------------------------------------------------- clutch calls
P['clutch-calls'] = ('Clutch Calls: every play in CLUTCH and when to call it',
 'Every Clutch Call in CLUTCH explained: Air it out, Flea flicker, QB keeper, Bring the blitz, Prevent defense and more, with tips on when each one works.',
 head('Clutch Calls: every play and when to call it', 'Close primetime and playoff games stop at the two-minute warning and hand you the decision. One call decides the game, so it pays to know what each option really depends on.') + """
<h2>When does a Clutch Call happen?</h2>
<p>A Clutch Call comes up in big games that are within one score with two minutes left. If you are behind or tied, you have the ball and pick an offensive play. If you are ahead, the opponent has the ball and you pick a defense. Each option shows its chance of success based on your players and the opponent, plus a note on what it means for the score, such as "TD wins, FG forces OT".</p>
<h2>Offense: when you are behind or tied</h2>
<table><tr><th>Call</th><th>What it depends on</th><th>Call it when</th></tr>
<tr><td><b>Air it out</b></td><td>Your QB and top WR against their defense</td><td>You have an elite QB and receiver. The best odds of any play when your passing game is strong.</td></tr>
<tr><td><b>Find the tight end</b></td><td>Your QB and TE</td><td>Your tight end is better than your receivers.</td></tr>
<tr><td><b>Grind it out</b></td><td>Your RB and OL, with a field goal if it stalls</td><td>You only need a field goal, or your run game is your strength.</td></tr>
<tr><td><b>Play for the field goal</b></td><td>Your kicker and the distance</td><td>A field goal wins it or forces overtime and you trust your kicker.</td></tr>
<tr><td><b>Flea flicker</b></td><td>Barely depends on ratings at all</td><td>You are outmatched. Against an elite defense, the trick play is the underdog's best weapon.</td></tr>
<tr><td><b>QB keeper</b></td><td>Your QB alone</td><td>Your quarterback is much better than their defense.</td></tr></table>
<h2>Defense: when you are ahead</h2>
<table><tr><th>Call</th><th>What it depends on</th><th>Call it when</th></tr>
<tr><td><b>Bring the blitz</b></td><td>Your DL and LB</td><td>You have a dominant pass rush.</td></tr>
<tr><td><b>Lock it down</b></td><td>Your CB and S</td><td>Your secondary is your strength.</td></tr>
<tr><td><b>Trust the coach</b></td><td>Your head coach, plus your defense against their offense</td><td>You drafted a great coach.</td></tr>
<tr><td><b>Prevent defense</b></td><td>Your CB, S and LB, but mostly the score</td><td>You lead by more than three, so they need a touchdown. It is a poor call when a field goal would beat you.</td></tr>
<tr><td><b>Spy the QB</b></td><td>Your LB and S</td><td>They have a dangerous running quarterback.</td></tr></table>
<h2>How to read the odds</h2>
<p>The percentage on each option is the chance the play works, not the chance you win. A field goal at 80% is worthless if you are down by four, which is why each option also shows what a success would do to the score. When in doubt, pick the play that wins the game outright, even at slightly lower odds than one that only forces overtime.</p>
<div class="tip"><p><b>Tip:</b> Your clutch record is shown on the home screen. The best players make the right call more than they make the safe one.</p></div>
""")

# ---------------------------------------------------------------------------------------------- rivals
DIV_NAMES = {10: 'Walk-on', 9: 'Practice Squad', 8: 'Rookie', 7: 'Starter', 6: 'Veteran', 5: 'Pro Bowl', 4: 'All-Pro', 3: 'Elite', 2: 'Legend', 1: 'Hall of Fame'}
WIN = {10: 50, 9: 75, 8: 100, 7: 150, 6: 200, 5: 275, 4: 375, 3: 500, 2: 650, 1: 850}
PROMO = {9: 1000, 8: 1500, 7: 2200, 6: 3000, 5: 4000, 4: 5500, 3: 7500, 2: 10000, 1: 15000}
SAFE = {9: 5, 8: 5, 7: 4, 6: 4, 5: 3, 4: 3, 3: 2, 2: 2, 1: 2}
rrows = ''.join(f"<tr><td><b>{d}</b> · {DIV_NAMES[d]}</td><td>{'Top division' if d == 1 else str(17 - d) + ' wins'}</td><td>{WIN[d]}</td><td>{f'{PROMO[d]:,}' if d in PROMO else '–'}</td><td>{SAFE.get(d, '–')}</td></tr>" for d in range(10, 0, -1))
P['rivals'] = ('Rivals guide: divisions, promotions and rewards in CLUTCH',
 'How the CLUTCH Rivals ladder works: all 10 divisions, wins needed to move up, coins per win, promotion bonuses, checkpoints and relegation.',
 head('Rivals: divisions, promotions and rewards', 'Rivals is the ladder for your My Club team. Everyone starts in Division 10 and climbs toward Division 1, the Hall of Fame. Here is exactly how it works.') + f"""
<h2>The basics</h2>
<p>Your club plays one game at a time against an opponent from your division. A win adds a point and pays coins. A loss takes a point away. Fill the bar and you are promoted. Lose with an empty bar and you drop a division, except in Division 10, which is the floor.</p>
<h2>Every division at a glance</h2>
<table><tr><th>Division</th><th>To move up</th><th>Coins per win</th><th>Bonus for reaching it (once a month)</th><th>Safe games after promotion</th></tr>{rrows}</table>
<p>The promotion bonus is paid the first time you reach each division in a month. If you drop and climb back up, the wins still pay coins, but the bonus does not pay again.</p>
<p>Each step up asks for one more win than the last, and opponents get stronger in every division. Division 10 opponents are weaker versions of real teams; by Division 1 you are facing near-perfect lineups.</p>
<h2>Checkpoints</h2>
<p>After every promotion, a checkpoint protects you for a few games, so one unlucky loss cannot send you straight back down. The lower divisions give you more protection. In Division 1 there is no promotion left, so your points become a cushion of up to five that guards your place at the top.</p>
<h2>Seasons and rewards</h2>
<p>Your division carries over from week to week, and the whole ladder resets to Division 10 at the start of each month. On top of the per-win coins and promotion bonuses, every week you played pays a reward for the best division you reached that week: 8,000 coins for Division 1, down to 100 for Division 10.</p>
<h2>How to climb faster</h2>
<ul>
<li><b>Fill every spot with a natural position.</b> Out-of-position players lose rating, and in the higher divisions every point counts. See the <a href="/positions">positions guide</a>.</li>
<li><b>Level up your best cards.</b> Each duplicate you pull of a card you own adds a star, and each star is worth a rating point in My Club.</li>
<li><b>Spend promotion coins on packs that fill weak spots.</b> A Pro pack guarantees at least one 90+ card. See <a href="/packs">packs and coins</a>.</li>
<li><b>Do not panic after a loss.</b> The checkpoint and your points are there to absorb bad luck.</li>
</ul>
""")

# ---------------------------------------------------------------------------------------------- packs
P['packs'] = ('Card packs, coins and card levels in CLUTCH',
 'What each CLUTCH card pack costs and contains, how coins are earned, how duplicates level up your cards, and what the Wildcard and sets do.',
 head('Card packs, coins and card levels', 'Cards are how you build your own team in CLUTCH. You get them only from packs, and packs are bought with coins you earn by playing. Nothing in the game costs real money.') + """
<h2>The four packs</h2>
<table><tr><th>Pack</th><th>Cost</th><th>Cards</th><th>Guarantee</th></tr>
<tr><td><b>Standard</b></td><td>600 coins</td><td>5</td><td>None. Mostly role players, with the odd star.</td></tr>
<tr><td><b>Pro</b></td><td>1,800 coins</td><td>5</td><td>At least one card rated 90 or higher</td></tr>
<tr><td><b>Legend</b></td><td>4,800 coins</td><td>3</td><td>At least one card rated 95 or higher</td></tr>
<tr><td><b>Icon</b></td><td>21,000 coins</td><td>5</td><td>Every card rated 95 or higher</td></tr></table>
<p>Packs draw from every card in the game: 2026 rosters, 2025 rosters and legends from the 1990s through the 2020s. Higher-rated cards are rarer. Outside the guaranteed slot, a 95+ card is about fifty times rarer than an average starter.</p>
<h2>How to earn coins</h2>
<ul>
<li><b>Seasons and modes:</b> every finished season, duel and puzzle pays coins and XP.</li>
<li><b>Rivals:</b> every win pays coins, and each new division pays a bonus. See the <a href="/rivals">Rivals guide</a>.</li>
<li><b>Daily streak:</b> play every day for growing rewards, including a free Pro pack on day 7 and a free Icon pack on day 30.</li>
<li><b>Sets:</b> collecting every card from one team's decade pays a bonus, and a whole franchise pays a much bigger one.</li>
<li><b>Selling:</b> spare cards can be sold in My Club, or traded with other players in the Transfer Market with a free account.</li>
</ul>
<h2>Duplicates and card levels</h2>
<p>Pulling a card you already own levels it up, to a maximum of three stars. Each star adds one rating point when that card plays for your club, so duplicates of your best players are never wasted.</p>
<h2>The Wildcard</h2>
<p>In Season and Gameday drafts you can play one card you own as a Wildcard, dropping him into your lineup instead of drafting from the spin. It is a great way to rescue a draft after a bad spin. Wildcards are switched off in the Daily Draft, challenges and online games so everyone competes on equal terms.</p>
<h2>Trade-In</h2>
<p>Have spare cards you do not need? Trade-In swaps five cards for a mystery pack. You might come out ahead, break even or drop a pack.</p>
<div class="tip"><p><b>Tip:</b> If you are saving for something big, Pro packs are the best value for building a Rivals team: the guaranteed 90+ card usually lands a starter.</p></div>
""")

# ---------------------------------------------------------------------------------------------- ratings article
UP = [('Chuba Hubbard', 'CAR', 'RB', 80, 89), ('Devin Bush', 'CHI', 'LB', 76, 83), ('Greg Rousseau', 'BUF', 'DL', 82, 87), ('Bryce Young', 'CAR', 'QB', 79, 84),
      ('Dak Prescott', 'DAL', 'QB', 86, 90), ('Brock Purdy', 'SF', 'QB', 90, 94), ('Mansoor Delane', 'KC', 'CB', 80, 84), ('Darnell Washington', 'PIT', 'TE', 76, 80),
      ('Xavier McKinney', 'GB', 'S', 91, 94), ('Joe Burrow', 'CIN', 'QB', 95, 97), ('Jahmyr Gibbs', 'DET', 'RB', 97, 99), ('Will Anderson Jr.', 'HOU', 'DL', 98, 99)]
DOWN = [('Justin Herbert', 'LAC', 'QB', 86, 79), ('Michael Penix Jr.', 'ATL', 'QB', 79, 73), ('DK Metcalf', 'PIT', 'WR', 86, 80), ('Justin Jefferson', 'MIN', 'WR', 95, 90),
        ('Jalen Carter', 'PHI', 'DL', 94, 89), ('Cooper DeJean', 'PHI', 'CB', 88, 83), ('Anthony Richardson', 'IND', 'QB', 70, 66), ('Lamar Jackson', 'BAL', 'QB', 92, 89), ('Josh Allen', 'BUF', 'QB', 98, 96)]
NEW = [('Ventrell Miller', 'JAX', 'LB', 89), ('Garrett Bolles', 'DEN', 'OL', 88), ('Evan Williams', 'GB', 'S', 87), ('Damien Lewis', 'CAR', 'OL', 86),
       ('Jonah Coleman', 'DEN', 'RB', 84), ('Blake Corum', 'LAR', 'RB', 80), ('Mike Green', 'BAL', 'DL', 80)]
tr = lambda L, cls: ''.join(f'<tr><td><b>{n}</b></td><td>{t}</td><td>{p}</td><td>{a}</td><td>{b}</td><td class="{cls}">{"+" if b > a else "−"}{abs(b - a)}</td></tr>' for n, t, p, a, b in L)
P['ratings-update-december-2026'] = ('CLUTCH ratings update, December 2026: biggest risers and fallers',
 "CLUTCH's December 2026 ratings update: Chuba Hubbard jumps 9, Justin Herbert drops 7, Jahmyr Gibbs hits 99, and 7 new cards join the game.",
 '<p class="meta">Ratings · December 2, 2026</p><h1>December ratings update: the biggest risers and fallers</h1>'
 '<p class="lede">Thirteen weeks into the 2026 season, we moved 37 player ratings and added seven new cards. Here is who climbed, who slid, and why.</p>' + f"""
<p>CLUTCH ratings are the game's own judgment of how good a player is right now, on a scale where 99 is the best in football. We update them during the season as the picture changes. A rating change affects new drafts, opponents and Rivals right away. Cards you already own keep their stars.</p>
<h2>The biggest risers</h2>
<table><tr><th>Player</th><th>Team</th><th>Pos</th><th>Was</th><th>Now</th><th>Change</th></tr>{tr(UP, 'up')}</table>
<h3>Chuba Hubbard, +9</h3>
<p>The biggest jump of the update. Hubbard has carried Carolina's offense, and at 89 he moves from a depth pick to a genuine first-choice running back on a Panthers spin.</p>
<h3>Bryce Young, +5</h3>
<p>Young's steadiest stretch as a pro earns him an 84. With Hubbard alongside him, a Carolina spin is no longer one to re-spin on sight.</p>
<h3>Brock Purdy and Dak Prescott, +4</h3>
<p>Purdy reaches 94 and Prescott returns to 90. Both are now strong enough to anchor a playoff team, which makes the 49ers and Cowboys two of the best quarterback spins in the game.</p>
<h3>Jahmyr Gibbs reaches 99</h3>
<p>Gibbs joins Will Anderson Jr. at the very top of the scale. He is now the best non-quarterback offensive pick in CLUTCH.</p>
<h2>The biggest fallers</h2>
<table><tr><th>Player</th><th>Team</th><th>Pos</th><th>Was</th><th>Now</th><th>Change</th></tr>{tr(DOWN, 'down')}</table>
<h3>Justin Herbert, −7</h3>
<p>A difficult season drops Herbert to 79. He can still start for you, but he is no longer a reason to celebrate a Chargers spin.</p>
<h3>Justin Jefferson, −5</h3>
<p>Jefferson drops from 95 to 90. He remains a starting receiver on almost any team, but he is no longer in the legend tier, where a single card can swing a season.</p>
<h3>Josh Allen and Lamar Jackson</h3>
<p>Small drops for two superstars. Allen at 96 is still one of the best players in the game, and Jackson at 89 remains a strong starter.</p>
<h2>Seven new cards</h2>
<table><tr><th>Player</th><th>Team</th><th>Pos</th><th>Rating</th></tr>{''.join(f'<tr><td><b>{n}</b></td><td>{t}</td><td>{p}</td><td>{r}</td></tr>' for n, t, p, r in NEW)}</table>
<p>These players earned a place on their team's draft board. They appear in drafts on their team's spin, as opponents, and in card packs.</p>
<h2>What this means for your drafts</h2>
<ul><li><b>Carolina is a real spin now.</b> Hubbard at 89 and Young at 84 give the Panthers two useful picks.</li>
<li><b>Quarterback depth improved.</b> Purdy, Prescott and Burrow all went up, so more spins offer a QB who can carry a team.</li>
<li><b>The Chargers and Falcons got harder.</b> With Herbert and Penix both down, look at other positions on those spins.</li></ul>
""")

# ---------------------------------------------------------------------------------------------- what's new
UPD = [
    ('December 7, 2026', 'Christmas prizes and a Rivals change', ['Two new prize fields: the Candy Cane Field for the top three and the Christmas Eve Field for the top five. The winner gets all three Christmas fields.', 'Four new Christmas trophies, including Holiday Spirit for scoring 300+ points.', 'Rivals promotion bonuses now pay once per division each month, so dropping and climbing back up no longer pays the bonus again.']),
    ('December 7, 2026', 'A bigger Christmas Cup', ['Fifteen scored seasons a day instead of five.', 'Bigger prizes: first place now wins 10 Icon packs, 50,000 coins and the Christmas Field, and second and third win Icon packs and coins too.', 'Fourth and fifth place now win prizes as well.']),
    ('December 1, 2026', 'Rivals pays more', ['Every Rivals win now pays coins.', 'Tougher opponents and bigger promotion bonuses in every division.', 'New Clutch Calls: the Flea flicker, QB keeper, Prevent defense and Spy the QB.']),
    ('December 1, 2026', 'The Christmas Cup', ['A holiday event: every finished Season scores points, and a Super Bowl is worth 100.', 'The top players win Icon and Legend packs, and first place unlocks the Christmas Field.', 'The event ends on Christmas morning.']),
    ('November 28, 2026', 'Daily streak', ['Play every day for growing rewards.', 'Day 7 pays a free Pro pack and day 30 a free Icon pack.']),
    ('November 24, 2026', 'A new home: clutchgame.app', ['CLUTCH moved to its own address. Progress moved over automatically.']),
    ('November 20, 2026', 'Tournaments', ['Up to eight friends draft at the same time, then play a bracket of live games. The best draft gets the top seed.']),
    ('November 16, 2026', 'The Great Reset', ['Everyone started fresh, with starting packs based on how strong their team was and 5% of their collection returned as coins.']),
    ('November 13, 2026', 'Transfer Market', ['Buy and sell cards with other players at any price, listed for one, two or five hours. Needs a free account.']),
    ('November 13, 2026', 'Fairer spins', ['Every team now has exactly the same chance to come up on the wheel.']),
    ('November 11, 2026', 'Accounts', ['Make a free account to save your progress and play on any phone.']),
    ('November 9, 2026', 'Trade-In and new ratings', ['Swap five spare cards for a mystery pack.', 'Ratings updated from the new season, with traded players on their new teams.']),
    ('November 4, 2026', 'Connections', ['A new daily puzzle: find four hidden groups of players.', 'Spare cards can now be sold in My Club.']),
]
P['whats-new'] = ("What's new in CLUTCH: every update",
 'The full history of CLUTCH updates: new modes, events, features and ratings changes, newest first.',
 head("What's new in CLUTCH", 'CLUTCH gets new features, events and ratings updates every week or two. Here is the full history, newest first. Ratings updates have their own articles, starting with the <a href="/ratings-update-december-2026">December 2026 update</a>.') +
 ''.join(f'<div class="card"><p class="meta">{d}</p><h3 style="margin-top:0">{t}</h3><ul>' + ''.join(f'<li>{i}</li>' for i in items) + '</ul></div>' for d, t, items in UPD))

# ---------------------------------------------------------------------------------------------- faq
FAQ = [
    ('Is CLUTCH free?', 'Yes. CLUTCH is free to play in your web browser. Everything in the game, including every card pack, is bought with coins you earn by playing. There is nothing to buy with real money.'),
    ('Do I need to download anything?', 'No. Open clutchgame.app in any modern browser. On a phone you can add it to your home screen and it then opens full-screen like an app, and most modes work offline.'),
    ('How is my progress saved?', 'Automatically, on your device, after every pick and every game. If you close the game in the middle of a season, a Continue card brings you back to the same spot. A free account backs your progress up and lets you play on more than one device.'),
    ('Are the players real?', 'CLUTCH uses current NFL rosters for drafting, plus 2025 rosters and legends from the 1990s through the 2020s in card packs. Ratings are the game\'s own opinion and are updated during the season.'),
    ('How are the games decided?', 'Each game is simulated from the two teams\' ratings, with the quarterback, offensive line and defensive line weighted most heavily. Better teams win more often, but upsets happen. Close big games pause at 2:00 for your Clutch Call.'),
    ('Is the wheel fair?', 'Yes. Every one of the 32 teams has exactly the same chance to come up on each spin.'),
    ('Why did a player\'s rating drop when I placed him?', 'He is playing out of position. Players lose rating points outside their natural position, for example 5 points for a receiver playing tight end. The <a href="/positions">positions guide</a> has the full table.'),
    ('How do I play with friends?', 'Choose Play with friends, open a room and share the code. Two to four phones can draft a season together, or up to eight can play a Tournament.'),
    ('What happens in Rivals if I lose?', 'You lose a point. If your bar is already empty you drop a division, unless you are in Division 10 or protected by a checkpoint after a promotion. See the <a href="/rivals">Rivals guide</a>.'),
    ('Is CLUTCH affiliated with the NFL?', 'No. CLUTCH is an independent fan-made game and is not affiliated with or endorsed by the NFL, the NFL Players Association or any team.'),
    ('How do I delete my data?', 'Use Reset all progress on the Me tab to clear your device, and Delete account in the account screen to remove an account. The <a href="/privacy.html">privacy policy</a> explains what is stored.'),
]
P['faq'] = ('CLUTCH FAQ: frequently asked questions',
 'Answers to common questions about CLUTCH: is it free, how saving works, how games are simulated, playing with friends, Rivals and more.',
 head('Frequently asked questions', 'Quick answers to the questions players ask most.') + ''.join(f'<div class="card"><h3>{q}</h3><p>{a}</p></div>' for q, a in FAQ))

# ---------------------------------------------------------------------------------------------- about
P['about'] = ('About CLUTCH',
 'CLUTCH is an independent, free football draft game made by a football fan. Learn what it is, why it exists and how it is made.',
 head('About CLUTCH', 'CLUTCH is a free football draft game that runs in your browser. It is made by one independent developer who loves football and wanted a draft game that feels like a real season.') + """
<h2>What CLUTCH is</h2>
<p>The idea is simple: you cannot pick any player you like. The wheel gives you a team, and you have to find the best pick on it. Twelve spins later you have a team that is part luck and part judgment, and then you get to watch it play a whole season, with the biggest moments left to you.</p>
<p>Around that core the game has grown into a collection of football modes: daily puzzles, a play-calling mode, head-to-head drafts with friends, and a club you build from cards and take up the Rivals ladder.</p>
<h2>How it is made</h2>
<p>CLUTCH is built with plain web technology, so it loads fast and works on almost any phone or computer without a download. Game results come from a simulation that weighs every position the way real football does, and it is tested over thousands of seasons so that good drafts are rewarded without making the outcome certain.</p>
<p>Player ratings are written and updated by hand during the season. They are opinions, and players argue about them, which is part of the fun. We publish an article whenever ratings change, like the <a href="/ratings-update-december-2026">December 2026 update</a>.</p>
<h2>Free to play</h2>
<p>CLUTCH is free. Coins and card packs are earned only by playing. The game may show ads to keep it free, and the <a href="/privacy.html">privacy policy</a> explains exactly what data is used and why.</p>
<h2>Not affiliated with the NFL</h2>
<p>CLUTCH is an independent fan-made game. It is not affiliated with, sponsored by or endorsed by the NFL, the NFL Players Association or any team.</p>
""")

# ---------------------------------------------------------------------------------------------- hub
hub = ('<p class="meta">CLUTCH guides</p><h1>CLUTCH guides and news</h1><p class="lede">CLUTCH is a free football draft game: spin an NFL team, draft a 12-man squad, then watch your season play out live and make the call when it matters. These guides explain every part of the game.</p>'
       '<h2>Start here</h2><div class="list">' + ''.join(f'<a href="/{s}"><b>{html.escape(t)}</b><span>{html.escape(d)}</span></a>' for s, t, d in ALL[:6]) + '</div>'
       '<h2>News and help</h2><div class="list">' + ''.join(f'<a href="/{s}"><b>{html.escape(t)}</b><span>{html.escape(d)}</span></a>' for s, t, d in ALL[6:]) + '</div>')
P['guides'] = ('CLUTCH guides: how to play, strategy and ratings', 'Guides for CLUTCH, the free football draft game: how to play, positions, Clutch Calls, Rivals, packs, ratings updates and FAQ.', hub)

for slug, (title, desc, body) in P.items():
    with open(os.path.join(ROOT, slug + '.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(page(slug, title, desc, body))
urls = ['/', '/guides'] + [f'/{s}' for s, _, _ in ALL] + ['/privacy.html']
with open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
            ''.join(f'  <url><loc>{SITE}{u}</loc><lastmod>{UPDATED}</lastmod></url>\n' for u in urls) + '</urlset>\n')
with open(os.path.join(ROOT, 'robots.txt'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(f'User-agent: *\nAllow: /\nDisallow: /tools/\nDisallow: /test/\n\nSitemap: {SITE}/sitemap.xml\n')
print('wrote', len(P), 'pages')
