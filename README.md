# Founder Sim

![Founder Sim dashboard preview](docs/preview.svg)

Test your own business idea over 12 weeks before spending real money.
Enter what you'd sell, who buys it, and your price — then make weekly
decisions (price, stock, marketing) and watch revenue, margin, cash,
customers, and rating respond. Real concepts in plain words: margin,
break-even, cash vs profit, marketing ROI, stockouts, repeat customers.

## Ideas welcome — yours will be reflected

This simulator is built in the open, and other people's ideas are
reflected in it. If you have an idea — a new business type, a more
realistic cost or event, a feature, or a fix — open an issue or a pull
request. Good ideas get built into the simulator, with credit.

다른 사람들의 아이디어도 반영합니다. 새 사업 종류, 더 현실적인 비용·이벤트,
기능, 수정 아이디어가 있으면 이슈나 풀 리퀘스트로 남겨 주세요.
좋은 아이디어는 크레딧과 함께 시뮬레이터에 실제로 반영됩니다.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000

## AI (optional)

The math engine (`src/lib/engine.ts`) is deterministic and always runs.
Gemini is used only to parse your idea into starting numbers and to
invent each week's market event. Without a key, built-in presets and
events are used instead — the app works fully offline.

To enable Gemini: copy `.env.example` to `.env.local` and set
`GEMINI_API_KEY`. The key is read server-side only and `.env.local`
is gitignored. Never commit a real key.

## Structure

- `src/lib/types.ts` — CompanyState, WeeklyDecision, WeekResult
- `src/lib/engine.ts` — simulateWeek math engine
- `src/lib/gemini.ts` — server-side Gemini JSON calls (env key only)
- `src/app/api/init-company/route.ts` — idea → starting state
- `src/app/api/next-week/route.ts` — market event + simulate one week
- `src/app/page.tsx` — dashboard UI
