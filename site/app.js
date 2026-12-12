// ============================================================
// 친구끼리 취향 합치기: 0단계 시제품
// 서버 없이 동작합니다. 사람들의 취향 숫자는 링크(# 뒤)에만 담깁니다.
// ============================================================

const MAX_PEOPLE = 8;

// ---------- 1. 벡터 계산에 쓰는 작은 도구들 ----------

// 여러 벡터의 평균: 같은 자리끼리 더해서 개수로 나눈다.
function average(vectors) {
  const sum = new Array(DIMENSIONS.length).fill(0);
  for (const v of vectors) {
    for (let i = 0; i < sum.length; i++) sum[i] += v[i];
  }
  return sum.map(x => x / vectors.length);
}

// 벡터 빼기: a - b (같은 자리끼리 뺀다)
function subtract(a, b) {
  return a.map((x, i) => x - b[i]);
}

// 내적: 같은 자리끼리 곱해서 모두 더한다.
function dot(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

// 길이(크기): 내적(자기 자신과) 의 제곱근
function length(a) {
  return Math.sqrt(dot(a, a));
}

// 코사인 유사도: 두 벡터가 같은 방향이면 1, 직각이면 0, 반대 방향이면 -1
function cosine(a, b) {
  const la = length(a), lb = length(b);
  if (la === 0 || lb === 0) return 0; // 길이가 0이면 방향이 없으므로 0으로 둔다
  return dot(a, b) / (la * lb);
}

// ---------- 2. 추천 계산 ----------

// 취향 벡터 = 고른 카드들의 평균 - 고르지 않은 카드들의 평균
function tasteVector(chosen, notChosen) {
  return subtract(average(chosen), average(notChosen));
}

// 여행지 점수를 "전체 평균"만큼 빼서 0 중심으로 맞춘다.
// (모든 곳이 공통으로 가진 부분을 빼야 차이점만 비교할 수 있다)
const PLACE_MEAN = average(PLACES.map(p => p.scores));
const CENTERED = PLACES.map(p => subtract(p.scores, PLACE_MEAN));

// 여러 사람의 취향으로 여행지 순위를 매긴다.
// 각 여행지마다: 사람별 코사인 유사도 → 그중 가장 낮은 값(min)이 그 여행지의 점수
function recommend(people) {
  const result = PLACES.map((place, idx) => {
    const each = people.map(taste => cosine(taste, CENTERED[idx]));
    return { place, each, score: Math.min(...each) };
  });
  result.sort((a, b) => b.score - a.score);
  return result;
}

// ---------- 3. 링크에 취향 담기 / 꺼내기 ----------
// 형식: #t=12,-30,5,0,40,-8_20,10,-5,...
//  - 한 사람 = 숫자 6개 (취향 값 × 100, 정수로 반올림)
//  - 사람끼리는 _ 로 구분

function encodePeople(people) {
  return people.map(v => v.map(x => Math.round(x * 100)).join(",")).join("_");
}

function decodePeople(hash) {
  const m = hash.match(/t=([-0-9,_]+)/);
  if (!m) return [];
  return m[1].split("_")
    .map(part => part.split(",").map(Number))
    .filter(v => v.length === DIMENSIONS.length && v.every(Number.isFinite))
    .map(v => v.map(x => Math.max(-100, Math.min(100, x)) / 100))
    .slice(0, MAX_PEOPLE);
}

function linkFor(people) {
  const base = location.href.split("#")[0];
  return base + "#t=" + encodePeople(people);
}

// ---------- 4. 화면 ----------

const app = document.getElementById("app");
let people = decodePeople(location.hash);
let step = 0;
let chosen = [];
let notChosen = [];

function showIntro() {
  let html = `<h1>우리 어디 갈까?</h1>
    <p class="lead">그림 카드 두 장 중 더 끌리는 쪽을 <b>12번</b> 고르면,<br>
    친구들 모두가 좋아할 전국 여행지를 찾아줘요.</p>`;
  if (people.length === 0) {
    html += `<p>먼저 골라 보고, 나온 링크를 친구에게 보내세요.</p>`;
  } else {
    html += `<p class="badge">지금까지 <b>${people.length}명</b>이 골랐어요. 이제 당신 차례예요!</p>`;
  }
  if (people.length >= MAX_PEOPLE) {
    html += `<p>최대 ${MAX_PEOPLE}명까지 참여할 수 있어요.</p>
      <button id="see">결과 보기</button>`;
  } else {
    html += `<button id="start">시작하기</button>`;
    if (people.length > 0) html += ` <button id="see" class="ghost">고르지 않고 결과만 보기</button>`;
  }
  app.innerHTML = html;
  const start = document.getElementById("start");
  if (start) start.onclick = () => { step = 0; chosen = []; notChosen = []; showPair(); };
  const see = document.getElementById("see");
  if (see) see.onclick = () => showResult(null);
}

function showPair() {
  const [a, b] = PAIRS[step];
  app.innerHTML = `
    <p class="progress">${step + 1} / ${PAIRS.length}</p>
    <div class="bar"><div style="width:${(step / PAIRS.length) * 100}%"></div></div>
    <h2>여행 가서 더 하고 싶은 건?</h2>
    <div class="pair">
      <button class="card" id="pickA"><span class="emoji">${a.emoji}</span><span>${a.label}</span></button>
      <button class="card" id="pickB"><span class="emoji">${b.emoji}</span><span>${b.label}</span></button>
    </div>`;
  document.getElementById("pickA").onclick = () => pick(a, b);
  document.getElementById("pickB").onclick = () => pick(b, a);
}

function pick(yes, no) {
  chosen.push(yes.scores);
  notChosen.push(no.scores);
  step++;
  if (step < PAIRS.length) {
    showPair();
  } else {
    const mine = tasteVector(chosen, notChosen);
    people = people.concat([mine]);
    history.replaceState(null, "", "#t=" + encodePeople(people));
    showResult(mine);
  }
}

function tasteBars(v) {
  return DIMENSIONS.map((name, i) => {
    const pct = Math.round(Math.abs(v[i]) * 50); // -1~1 을 막대 0~50% 로
    const side = v[i] >= 0 ? "pos" : "neg";
    return `<div class="dim"><span class="dname">${name}</span>
      <span class="track"><span class="fill ${side}" style="width:${pct}%"></span></span>
      <span class="dval">${v[i] >= 0 ? "+" : ""}${v[i].toFixed(2)}</span></div>`;
  }).join("");
}

function showResult(mine) {
  const link = linkFor(people);
  let html = `<h1>추천 결과</h1>
    <p class="badge">참여한 사람 <b>${people.length}명</b>의 취향을 합쳤어요.</p>`;

  if (mine) {
    html += `<h2>나의 취향</h2>
      <p class="hint">오른쪽(초록)은 좋아하는 쪽, 왼쪽(주황)은 덜 좋아하는 쪽이에요.</p>
      <div class="taste">${tasteBars(mine)}</div>`;
  }

  html += `<h2>모두가 만족할 곳 TOP 5</h2>
    <p class="hint">각 여행지에서 <b>가장 덜 좋아하는 사람의 점수</b>로 순위를 매겼어요.<br>
    갈 수 있는 지역을 골라 보세요.</p>
    <div class="areas">${["전국"].concat(AREAS).map(a =>
      `<button class="chip${a === "전국" ? " on" : ""}" data-area="${a}">${a}</button>`).join("")}</div>
    <ol class="places" id="recs"></ol>`;

  html += `<h2>다음 친구에게 보내기</h2>
    <p class="hint">아래 링크에 지금까지의 취향이 담겨 있어요. 친구가 이 링크로 고르면 결과가 합쳐져요.<br>
    친구는 고른 뒤 나온 <b>새 링크</b>를 다음 사람에게 보내면 돼요.</p>
    <div class="share"><input id="link" readonly value="${link}">
    <button id="copy">복사</button></div>
    <p id="copied" class="hint"></p>
    <button id="restart" class="ghost">처음 화면으로</button>
    <p class="note">⚠ 시제품: 여행지 25곳의 점수는 모두 임시 예시예요.</p>`;
  app.innerHTML = html;

  // 지역 고르기: 전체 순위에서 고른 권역만 남기고 위에서 5곳
  const all = recommend(people);
  function renderRecs(area) {
    const list = all.filter(r => area === "전국" || r.place.area === area).slice(0, 5);
    document.getElementById("recs").innerHTML = list.map(r => {
      const each = r.each.map((s, i) => `${i + 1}번 ${s >= 0 ? "+" : ""}${s.toFixed(2)}`).join(" · ");
      return `<li><span class="emoji">${r.place.emoji}</span>
        <div><b>${r.place.name}</b> <small>${r.place.region}</small><br>
        <small>최저 점수 ${r.score >= 0 ? "+" : ""}${r.score.toFixed(2)} (${each})</small></div></li>`;
    }).join("");
  }
  document.querySelectorAll(".chip").forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll(".chip").forEach(b => b.classList.remove("on"));
      btn.classList.add("on");
      renderRecs(btn.dataset.area);
    };
  });
  renderRecs("전국");

  document.getElementById("copy").onclick = async () => {
    const input = document.getElementById("link");
    try { await navigator.clipboard.writeText(input.value); }
    catch (e) { input.select(); document.execCommand("copy"); }
    document.getElementById("copied").textContent = "복사했어요! 카톡 등에 붙여넣어 보내세요.";
  };
  document.getElementById("restart").onclick = showIntro;
}

// 이미 열린 창에 새 링크를 붙여넣어도(# 뒤만 바뀜) 처음 화면으로 다시 읽는다.
window.addEventListener("hashchange", () => {
  const fromLink = decodePeople(location.hash);
  if (encodePeople(fromLink) !== encodePeople(people)) {
    people = fromLink;
    showIntro();
  }
});

showIntro();
