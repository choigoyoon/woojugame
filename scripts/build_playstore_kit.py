"""Builds 24-bit RGB (no-alpha, colorType=2) Google Play Console graphic assets in dist/play-store-kit/."""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests"))
from browser_support import ArcadeBrowser

KIT = ROOT / "dist" / "play-store-kit"
KIT.mkdir(parents=True, exist_ok=True)


def save_rgb24(src_path: Path, dst_path: Path, bg=(11, 19, 43)):
    with Image.open(src_path) as im:
        if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
            rgba = im.convert("RGBA")
            canvas = Image.new("RGB", rgba.size, bg)
            canvas.paste(rgba, mask=rgba.split()[3])
            canvas.save(dst_path, format="PNG", optimize=True)
        else:
            im.convert("RGB").save(dst_path, format="PNG", optimize=True)


SEED_FAMILY_JS = """async () => {
  const { Profile } = await import('./js/profile.js');
  const { Arcade, PLAY_MODES } = await import('./js/arcade.js');
  const { CURRICULUM_BANK, recordCurriculumResult } = await import('./js/curriculum.js');
  const { readStarCode, writeStarCode } = await import('./js/game-mods.js');
  const { buyOrEquipPet, todayKey } = await import('./js/progression.js');
  const { writeFunRecord } = await import('./js/fun-games.js');
  const { switchChildSlot, readAcademy, writeAcademy } = await import('./js/academy.js');

  localStorage.clear();
  const p = new Profile(localStorage);
  const app = new Arcade(p, () => 0.4);
  const seenGuides = Object.fromEntries(PLAY_MODES.map(m => [m, true]));

  // Slot 2 (3호 대원): 7-8세, 21 thinking stars, 19 curriculum items mastered
  switchChildSlot(p, app, 2);
  p.setAgeBand('7-8');
  p.credit(1240);
  buyOrEquipPet(p, 'pico');
  for (const q of CURRICULUM_BANK['7-8'].slice(0, 19)) recordCurriculumResult(p, q.id, true);
  const sc2 = readStarCode(p);
  sc2.puzzles = { 0:3, 1:3, 2:3, 3:3 };
  sc2.prismPuzzles = { 0:3, 1:3 };
  sc2.orbitPuzzles = { 0:3 };
  writeStarCode(p, sc2);
  writeFunRecord(p, 'merge', { best: 1850, maxTier: 7 });
  writeFunRecord(p, 'starrun', { best: 1450, maxConstellations: 2 });

  // Slot 1 (2호 대원): 9-10세, 33 thinking stars, 28 curriculum items mastered
  switchChildSlot(p, app, 1);
  p.setAgeBand('9-10');
  p.credit(2680);
  p.buy('cat', true);
  buyOrEquipPet(p, 'coco');
  for (const q of CURRICULUM_BANK['9-10'].slice(0, 28)) recordCurriculumResult(p, q.id, true);
  const sc1 = readStarCode(p);
  sc1.puzzles = { 0:3, 1:3, 2:3, 3:3, 4:3 };
  sc1.prismPuzzles = { 0:3, 1:3, 2:3, 3:3 };
  sc1.orbitPuzzles = { 0:3, 1:3 };
  writeStarCode(p, sc1);
  writeFunRecord(p, 'starrun', { best: 2650, maxConstellations: 3 });
  writeFunRecord(p, 'survivor', { best: 1920, maxLevel: 8 });

  // Slot 0 (1호 대원 — Active): 9-10세, 54 thinking stars, 42 curriculum items mastered, 5-day streak, rescued train
  switchChildSlot(p, app, 0);
  p.setAgeBand('9-10');
  p.data.coins = 4850;
  p.buy('visor', true);
  p.buy('mint', true);
  p.buy('jet', true);
  p.data.progress.battle.cleared = 3;
  p.data.progress.battle.harbor.rescued = 7;
  p.data.progress.stairs.cleared = 1;
  p.data.progress.runner.cleared = 3;
  p.data.progress.plaza.cleared = 3;
  p.data.stats = { playMs: 68 * 60000, brakes: 12, brakeWins: 11, gates: 18, gateWins: 16, sentences: 10, missions: 9, missionWins: 8 };
  await p.setPin('2468');
  p.save();
  buyOrEquipPet(p, 'goldbot');

  for (const subj of ['korean', 'math', 'science']) {
    for (const q of CURRICULUM_BANK['9-10'].filter(x => x.subject === subj).slice(0, 14)) {
      recordCurriculumResult(p, q.id, true);
    }
  }
  const curRaw = JSON.parse(localStorage.getItem('uju-curriculum-v1'));
  curRaw.wrongQueue = [{ id: 'ma_910_15', due: 1, misses: 1 }, { id: 'sc_910_15', due: 2, misses: 1 }];
  curRaw.stats.reviewClears = 9;
  localStorage.setItem('uju-curriculum-v1', JSON.stringify(curRaw));

  const sc0 = readStarCode(p);
  sc0.puzzles = { 0:3, 1:3, 2:3, 3:3, 4:3, 5:3, 6:3, 7:3 };
  sc0.prismPuzzles = { 0:3, 1:3, 2:3, 3:3, 4:3, 5:3 };
  sc0.orbitPuzzles = { 0:3, 1:3, 2:3, 3:3 };
  for (const k of ['starrun', 'breaker', 'merge']) sc0.mods[k] = { ...sc0.mods[k], enabled: true };
  sc0.customPuzzle = { ...sc0.customPuzzle, verified: true, verifiedPar: 4 };
  sc0.customPrism = { ...sc0.customPrism, verified: true };
  sc0.customOrbit = { ...sc0.customOrbit, verified: true };
  writeStarCode(p, sc0);

  writeFunRecord(p, 'merge', { best: 1420, maxTier: 6, maxMerges: 18 });
  writeFunRecord(p, 'breaker', { best: 1680, maxWave: 4 });
  writeFunRecord(p, 'shooter', { best: 2450, maxWave: 4 });
  writeFunRecord(p, 'survivor', { best: 1890, maxLevel: 6, eliteKills: 3 });
  writeFunRecord(p, 'stairs', { best: 64, bestStep: 64 });
  writeFunRecord(p, 'starrun', { best: 3850, maxConstellations: 3 });
  const funRaw = JSON.parse(localStorage.getItem('uju.arcade.fun.v1'));
  funRaw.cog = { inhibitWins: 21, inhibitTotal: 23, patternWins: 27, patternTotal: 30, memoryWins: 11, memoryTotal: 12, planWins: 26, planTotal: 28 };
  funRaw.guides = seenGuides;
  localStorage.setItem('uju.arcade.fun.v1', JSON.stringify(funRaw));
  localStorage.setItem('uju.arcade.fun.v1.backup', JSON.stringify(funRaw));

  const today = todayKey();
  const baseMs = new Date(today + 'T12:00:00').getTime();
  const stamps = [];
  for (let d = 4; d >= 0; d--) stamps.push(todayKey(new Date(baseMs - d * 86400000)));
  const ac = readAcademy(p, today);
  ac.dailyLimitMin = 30;
  ac.slots[0].placementDone = true;
  ac.slots[0].placementScore = 5;
  ac.slots[0].placementBand = '9-10';
  ac.slots[0].todayDate = today;
  ac.slots[0].todayPlayMs = 18 * 60000;
  ac.slots[0].stampDates = stamps;
  ac.slots[0].course = { date: today, step1Warmup: 3, step2Played: true, step3Wrap: 1, completed: false, claimed: false };
  writeAcademy(p, ac, today);

  const dump = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    dump[k] = localStorage.getItem(k);
  }
  return dump;
}"""


def prepare_rich_scenes(page, prefix_is_phone=True):
    """Captures crisp gameplay & portfolio scenes from an already-seeded page."""
    if prefix_is_phone:
        # 01: Floor 1 Flagship Lobby
        page.wait_for_timeout(380)
        page.screenshot(path=str(KIT / "playstore-01-lobby-floor1.png"))

        # 02: StarRun Cookie Run Adventure mid-jump
        page.locator("#mode-starrun").click(force=True)
        page.wait_for_timeout(420)
        page.keyboard.press("Space")
        page.wait_for_timeout(160)
        page.screenshot(path=str(KIT / "playstore-02-starrun.png"))
        page.wait_for_timeout(920)
        page.locator("#home").click(force=True)
        page.wait_for_function("() => window.__uju.snapshot().screen === 'lobby'")
        page.wait_for_timeout(240)

        # 03: StarCode Visual Block Coding (Stage 2-1 Loop assembled!)
        page.locator("#mode-starcode").click(force=True)
        page.wait_for_timeout(220)
        page.locator("#code-tab-puzzle").click(force=True)
        page.wait_for_timeout(140)
        page.locator("#puz-ch-1").click(force=True)
        page.wait_for_timeout(120)
        page.keyboard.press("Digit5")
        page.keyboard.press("Digit1")
        page.keyboard.press("Digit2")
        page.wait_for_timeout(200)
        page.screenshot(path=str(KIT / "playstore-03-starcode.png"))
        page.locator("#home").click(force=True)
        page.wait_for_timeout(280)

        # 04: Floor 2 New Brain & Physics Lobby
        page.locator("#lobby-deck").click(force=True)
        page.wait_for_timeout(300)
        page.screenshot(path=str(KIT / "playstore-04-lobby-floor2.png"))

        # 05: Prism Laser Maze Stage 2-1 with Chromatic Beam Splitter splitting golden ray into cyan + magenta!
        page.locator("#mode-prism").click(force=True)
        page.wait_for_timeout(240)
        page.locator("#prism-ch-1").click(force=True)
        page.wait_for_timeout(120)
        page.locator("#prism-tool-split").click(force=True)
        box = page.locator("#prism-grid").bounding_box()
        page.mouse.click(box["x"] + box["width"] * (2.5 / 6), box["y"] + box["height"] * (2.5 / 6))
        page.wait_for_timeout(220)
        page.screenshot(path=str(KIT / "playstore-05-prism.png"))
        page.locator("#home").click(force=True)
        page.wait_for_timeout(280)

        # 06: Gravity Orbit Slingshot Stage 1-3 swing-by flight in motion!
        page.locator("#mode-orbit").click(force=True)
        page.wait_for_timeout(240)
        page.locator("#orbit-st-2").click(force=True)
        page.wait_for_timeout(100)
        page.locator("#orbit-fire").click(force=True)
        page.wait_for_timeout(360)
        page.screenshot(path=str(KIT / "playstore-06-orbit.png"))
        page.locator("#home").click(force=True)
        page.wait_for_timeout(280)

        # 07: Parent Safety & 3-Sibling Family Portfolio Dashboard
        page.locator("#parents").click(force=True)
        page.wait_for_timeout(260)
        q = page.evaluate("window.__uju.snapshot().center.question")
        for ch in str(q[0] * q[1]):
            page.locator(f"#digit-{ch}").click(force=True)
        page.locator("#confirm").click(force=True)
        page.wait_for_timeout(180)
        for ch in "2468":
            page.locator(f"#digit-{ch}").click(force=True)
        page.locator("#confirm").click(force=True)
        page.wait_for_function("() => window.__uju.snapshot().center.stage === 'dashboard'")
        page.wait_for_timeout(300)
        page.screenshot(path=str(KIT / "playstore-07-parent-center.png"))
        page.locator("#home").click(force=True)
        page.wait_for_timeout(280)

        # 08: Starlight Academy · 3-Child Profile Switcher · 3-Step Course & 7-Day Stamp Board
        page.locator("#lobby-deck").click(force=True)
        page.wait_for_timeout(160)
        page.locator("#codex-open").click(force=True)
        page.wait_for_timeout(240)
        page.locator("#codex-tab-academy").click(force=True)
        page.wait_for_timeout(260)
        page.screenshot(path=str(KIT / "playstore-08-academy-codex.png"))


with ArcadeBrowser() as h:
    base_url = h.page.url.split("?")[0]
    # Build canonical 3-sibling storage snapshot using real ES modules
    seed_ctx = h.browser.new_context(viewport={"width": 360, "height": 640})
    seed_page = seed_ctx.new_page()
    seed_page.goto(base_url + "?playstore=1")
    seed_page.wait_for_timeout(250)
    seed_dump = seed_page.evaluate(SEED_FAMILY_JS)
    seed_ctx.close()

    init_seed_script = (
        "if (!sessionStorage.getItem('ps_kit_seeded')) {\n"
        "  const data = " + __import__("json").dumps(seed_dump, ensure_ascii=False) + ";\n"
        "  localStorage.clear();\n"
        "  for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);\n"
        "  sessionStorage.setItem('ps_kit_seeded', '1');\n"
        "}\n"
    )

    # 1. Phone 1080x1920 (360x640 @ DPR 3) — Full 8-Slot Play Store Carousel (01..08)
    ctx3 = h.browser.new_context(viewport={"width": 360, "height": 640}, device_scale_factor=3)
    ctx3.add_init_script(init_seed_script)
    phone_page = ctx3.new_page()
    phone_page.goto(base_url + "?debug=1&playstore=1")
    phone_page.wait_for_function("() => Boolean(window.__uju)")
    prepare_rich_scenes(phone_page, prefix_is_phone=True)
    ctx3.close()

    # 2. 7-inch Tablet/Foldable (1200x1920) & 10-inch Tablet/Chromebook (1600x2560) Store Screenshots (>= 1080px per side!)
    for prefix, vw, vh in [("tab7", 600, 960), ("tab10", 800, 1280)]:
        tctx = h.browser.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=2)
        tctx.add_init_script(init_seed_script)
        tpage = tctx.new_page()
        tpage.goto(base_url + "?debug=1&playstore=1")
        tpage.wait_for_function("() => Boolean(window.__uju)")
        tpage.wait_for_timeout(360)
        tpage.screenshot(path=str(KIT / f"playstore-{prefix}-01-lobby.png"))

        tpage.locator("#mode-starcode").click(force=True)
        tpage.wait_for_timeout(220)
        if prefix == "tab10":
            tpage.locator("#code-tab-puzzle").click(force=True)
            tpage.wait_for_timeout(120)
            tpage.locator("#puz-ch-1").click(force=True)
            tpage.wait_for_timeout(120)
            tpage.keyboard.press("Digit5")
            tpage.keyboard.press("Digit1")
            tpage.keyboard.press("Digit2")
        tpage.wait_for_timeout(200)
        tpage.screenshot(path=str(KIT / f"playstore-{prefix}-02-starcode.png"))
        tpage.locator("#home").click(force=True)
        tpage.wait_for_timeout(260)

        tpage.locator("#lobby-deck").click(force=True)
        tpage.wait_for_timeout(220)
        tpage.locator("#mode-prism").click(force=True)
        tpage.wait_for_timeout(240)
        tpage.locator("#prism-ch-1").click(force=True)
        tpage.wait_for_timeout(120)
        tpage.locator("#prism-tool-split").click(force=True)
        pbox = tpage.locator("#prism-grid").bounding_box()
        tpage.mouse.click(pbox["x"] + pbox["width"] * (2.5 / 6), pbox["y"] + pbox["height"] * (2.5 / 6))
        tpage.wait_for_timeout(220)
        tpage.screenshot(path=str(KIT / f"playstore-{prefix}-03-prism.png"))
        tpage.locator("#home").click(force=True)
        tpage.wait_for_timeout(260)

        tpage.locator("#mode-orbit").click(force=True)
        tpage.wait_for_timeout(240)
        tpage.locator("#orbit-st-2").click(force=True)
        tpage.wait_for_timeout(100)
        tpage.locator("#orbit-fire").click(force=True)
        tpage.wait_for_timeout(360)
        tpage.screenshot(path=str(KIT / f"playstore-{prefix}-04-orbit.png"))
        tctx.close()

# 3. Convert Icon (512x512), Feature Graphic (1024x500), 8 Phone Screenshots (1080x1920), and 8 Tablet Screenshots to 24-bit RGB (no alpha)
save_rgb24(ROOT / "icons" / "icon-512.png", KIT / "playstore-icon-512-rgb24.png")
save_rgb24(ROOT / "icons" / "feature-graphic-1024x500.png", KIT / "playstore-feature-1024x500-rgb24.png")
for png in sorted(KIT.glob("playstore-*.png")):
    save_rgb24(png, png)

print("PLAYSTORE_RGB24_KIT_OK")
