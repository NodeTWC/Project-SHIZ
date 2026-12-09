"use strict";
window.Dominion = {
    active: false, authority: false,
    shuffle(items, random = Math.random) {
        const a = items.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    },
    pairs(items, random = Math.random, shuffle = true) {
        const a = shuffle ? this.shuffle(items, random) : items.slice();
        // If odd, add a new special slot even if another survives.
        if (a.length % 2) a.push(this.wild());
        const pairs = []; for(let i=0;i<a.length;i+=2) pairs.push([a[i],a[i+1]]);
        return pairs;
    },
    wild(count = 1) { count = Math.min(count, WILD_CARD_MAX_STACK); return {wild:true, count, title:count > 1 ? `WILD CARD ×${count}` : "WILD CARD"}; },
    pick(pair, random = Math.random) { return pair[random() < 0.5 ? 0 : 1]; },
    running: false, paused: false,
    rounds: [], pending: null, advancing: false, gate: null,
    abortRequested: false, confirming: false, abortWait: null,
    checkAbort() { if (this.abortRequested) throw new Error("DOMINION_CEASEFIRE"); },
    async delay(ms) { await sleep(ms); await this.waitConfirmation(); },
    async waitConfirmation() { while (this.confirming) await sleep(50); this.checkAbort(); },
    syncAbort(show) { for (const id of ["domAbort", "domChartAbort"]) this.el(id).hidden = !show; },
    requestAbort() {
        if (!App.isRunning || !this.active || this.confirming || this.abortRequested) return;
        this.confirming = true; this.refreshGate();
        this.el("domAbortDialog").showModal(); this.el("domAbortNo").focus();
    },
    answerAbort(yes) {
        if (!this.confirming) return;
        this.confirming = false; this.el("domAbortDialog").close();
        if (!yes) { this.refreshGate(); return; }
        this.abortRequested = true;
        if (this.gate) clearTimeout(this.gate.timer);
        Sound.stopAll();
        if (this.abortWait) this.abortWait(new Error("DOMINION_CEASEFIRE"));
    },
    manual() { return this.el("domProgress").dataset.value === "manual"; },
    syncAuto() {
        for (const id of ["domAutoToggle", "domChartAutoToggle"]) {
            const button = this.el(id);
            button.hidden = !this.running || this.manual();
            button.textContent = this.paused ? "START" : "STOP";
            button.setAttribute("aria-label", this.paused ? "Resume automatic progression" : "Pause automatic progression");
            button.classList.toggle("paused", this.paused);
        }
    },
    toggleAuto() {
        if (!this.running || this.manual()) return;
        this.paused = !this.paused;
        Terminal.system(this.paused ? "AUTO PAUSE REQUESTED" : "AUTO PROGRESSION RESUMED");
        this.syncAuto(); this.refreshGate();
    },
    syncProgress(value) {
        for (const id of ["domProgress", "domChartProgress"]) {
            const control = this.el(id); control.dataset.value = value;
            for (const button of control.querySelectorAll("button[data-mode]")) {
                button.setAttribute("aria-pressed", String(button.dataset.mode === value));
                button.disabled = !this.active;
            }
        }
    },
    changeProgress(value) {
        if (!this.active || !["manual", "auto"].includes(value)) return;
        this.syncProgress(value);
        Terminal.system("PROGRESSION : " + value.toUpperCase());
        this.paused = false; this.syncAuto();
        this.refreshGate();
    },
    refreshGate() {
        const gate = this.gate; if (!gate) return;
        clearTimeout(gate.timer); gate.timer = null;
        this.el(gate.id).hidden = !this.manual();
        if (gate.id === "domNext") {
            const fallback = this.el("domExecute"); fallback.textContent = gate.text; fallback.hidden = !this.manual(); fallback.onclick = () => this.advance();
        }
        if (!this.manual() && !this.paused && !this.confirming && !this.abortRequested) gate.timer = setTimeout(() => { if (this.gate === gate && !this.manual() && !this.paused && !this.confirming && !this.abortRequested) this.advance(); }, gate.delay);
    },
    el(id) { return document.getElementById(id); },
    bind() {
        for (const id of ["domAbort", "domChartAbort"]) this.el(id).onclick = () => this.requestAbort();
        this.el("domAbortYes").onclick = () => this.answerAbort(true);
        this.el("domAbortNo").onclick = () => this.answerAbort(false);
        this.el("domAbortDialog").addEventListener("cancel", e => { e.preventDefault(); this.answerAbort(false); });
        for (const id of ["domAutoToggle", "domChartAutoToggle"]) this.el(id).onclick = () => this.toggleAuto();
        for (const id of ["domProgress", "domChartProgress"]) {
            for (const button of this.el(id).querySelectorAll("button[data-mode]")) button.onclick = () => { if (button.dataset.mode !== this.el("domProgress").dataset.value) this.changeProgress(button.dataset.mode); };
        }
        this.el("bracketToggle").onclick = () => this.open();
        this.el("domSaveChart").onclick = () => this.saveChart();
        this.el("domClose").onclick = () => this.close();
        this.el("domBracket").addEventListener("cancel", e => { e.preventDefault(); this.close(); });
        this.el("domNext").onclick = () => this.advance();
        window.addEventListener("resize", () => { this.scheduleLinks(); this.fitMatch(); });
        if (typeof ResizeObserver !== "undefined") {
            this.linkObserver = new ResizeObserver(() => this.scheduleLinks());
            this.linkObserver.observe(this.el("dominionRounds"));
            this.linkObserver.observe(this.el("domBracketScroll"));
        }
        document.fonts?.ready.then(() => this.scheduleLinks());
    },
    sync() {
        this.syncAuto();
        this.el("bracketToggle").hidden = !this.active;
        this.el("domProgressLabel").hidden = !this.active;
        this.syncProgress(this.el("domProgress").dataset.value);
    },
    clear() {
        this.abortRequested = false; this.confirming = false; this.abortWait = null; this.syncAbort(false);
        this.el("domAbortDialog").close();
        this.selectedTargets=[]; this.running = false; this.paused = false; this.syncAuto();
        this.hideMatch();
        if (this.gate) clearTimeout(this.gate.timer);
        this.gate = null;
        this.authority = false; this.advancing = false; this.pending = null; this.rounds = [];
        document.body.classList.remove("dominion-authority", "dom-match-active");
        this.el("dominionPanel").hidden = true;
        this.el("domExecute").hidden = true; this.el("domNext").hidden = true;
        this.el("domBracket").close();
        this.el("dominionRounds").querySelectorAll(".dom-column").forEach(e => e.remove());
        this.el("domLinks").replaceChildren();
        this.el("domBracketStatus").textContent = "TOURNAMENT NOT INITIALIZED";
        const choice = this.el("dominionChoice"); choice.hidden = true; choice.replaceChildren();
    },
    open() {
        const dialog = this.el("domBracket");
        if (!dialog.open) dialog.showModal();
        this.fitChart();
        this.drawLinks();
        this.scheduleLinks();
    },
    fitChart() {
        const root = this.el("dominionRounds"), viewport = this.el("domBracketScroll");
        const w = root.offsetWidth, h = root.offsetHeight;
        if (!w || !h || !viewport.clientWidth || !viewport.clientHeight) return;
        const scale = Math.min(1, viewport.clientWidth / w, viewport.clientHeight / h);
        root.style.transform = `translate(${(viewport.clientWidth-w*scale)/2}px, ${(viewport.clientHeight-h*scale)/2}px) scale(${scale})`;
        this.el("domSaveChart").disabled = !root.querySelector(".dom-column") || !!this.savingChart;
    },
    async saveChart() {
        const root = this.el("dominionRounds"), button = this.el("domSaveChart");
        if (this.savingChart || !root.querySelector(".dom-column")) return;
        if (typeof html2canvas === "undefined") { alert("画像保存機能を読み込めませんでした。"); return; }
        this.savingChart = true; button.disabled = true; button.textContent = "SAVING...";
        let stage;
        try {
            this.drawLinks();
            const w = root.offsetWidth, h = root.offsetHeight;
            stage = document.createElement("div");
            Object.assign(stage.style,{position:"fixed",left:"-100000px",top:"0",width:`${w}px`,background:"#100b10",color:"#ff999f",pointerEvents:"none"});
            const heading = document.createElement("div");
            heading.textContent = "A.R.C.S. // DOMINION MODE — TOURNAMENT CHART";
            Object.assign(heading.style,{padding:"20px 24px",fontSize:"22px",fontWeight:"bold",color:"#ff626c"});
            const copy = root.cloneNode(true);
            Object.assign(copy.style,{position:"relative",left:"0",top:"0",transform:"none",width:`${w}px`,height:`${h}px`,minWidth:"0"});
            stage.append(heading,copy); document.body.append(stage);
            const height = stage.offsetHeight;
            const scale = Math.min(2, 16384/w, 16384/height, Math.sqrt(32000000/(w*height)));
            const canvas = await html2canvas(stage,{backgroundColor:"#100b10",scale,width:w,height,windowWidth:window.innerWidth,windowHeight:window.innerHeight});
            const blob = await new Promise(resolve => canvas.toBlob(resolve,"image/png"));
            if (!blob) throw new Error("PNG encoding failed");
            const url = URL.createObjectURL(blob), a = document.createElement("a");
            a.href=url; a.download=`ARCS_DOMINION_${new Date().toISOString().replace(/[:.]/g,"-")}.png`; a.click();
            setTimeout(()=>URL.revokeObjectURL(url),30000);
            Terminal.system("TOURNAMENT CHART PNG SAVED");
        } catch(error) { console.error(error); alert("トーナメント表の画像保存に失敗しました。"); }
        finally { stage?.remove(); this.savingChart=false; button.textContent="SAVE PNG"; this.fitChart(); }
    },
    scheduleLinks() {
        if (!this.el("domBracket").open || this.linkFrame) return;
        this.linkFrame = requestAnimationFrame(() => {
            this.linkFrame = 0; this.fitChart(); this.drawLinks();
        });
    },
    close() { this.el("domBracket").close(); },
    advance() {
        if (!this.pending || this.confirming || this.abortRequested) return;
        const resolve = this.pending; this.pending = null; this.abortWait = null;
        if (this.gate) clearTimeout(this.gate.timer);
        this.gate = null;
        this.el("domNext").hidden = true; this.el("domExecute").hidden = true;
        this.close(); resolve();
    },
    waitButton(id, text, delay) {
        this.checkAbort();
        const button = this.el(id); button.textContent = text;
        return new Promise((resolve,reject) => {
            this.abortWait = reject;
            this.pending = resolve;
            this.gate = {id, text, delay, timer:null};
            button.onclick = () => this.advance();
            this.refreshGate();
        });
    },
    status(text) { this.el("dominionStatus").textContent = text; setSystemMessage(text); },
    node(entry, text) {
        const el = document.createElement("div"); el.className = "dom-entry" + (entry?.wild ? " wild" : "");
        el.textContent = text ?? entry?.title ?? ""; return el;
    },
    prepareChart(count) {
        const root = this.el("dominionRounds");
        for (let r=1; count>1; r++) {
            const odd = count % 2;
            count=Math.ceil(count/2);
            const slots = Array.from({length:count},()=>[null,null]);
            if (odd) slots[count-1][1] = {wild:true, title:"WILD CARD"};
            this.buildColumn(slots,r,true);
        }
    },
    buildColumn(pairs, round, placeholder=false) {
        const column = document.createElement("section"); column.className = "dom-column";
        const h = document.createElement("h3"); h.textContent = pairs.length === 1 ? "GRAND FINAL" : `ROUND ${String(round).padStart(2,"0")}`; column.append(h);
        const matches = pairs.map((pair,i) => {
            const row = document.createElement("div"); row.className = "dom-bracket-match";
            const label = document.createElement("small"); label.textContent = `MATCH ${i+1}`;
            const cards = pair.map(e => this.node(e)); const out = this.node(null); out.classList.add("dom-output");
            row.append(label,cards[0],cards[1],out); column.append(row); return {pair,row,cards,out,winner:null};
        });
        if(pairs.length===1) { const label=document.createElement("span"); label.className="dom-champion-label"; label.textContent="CHAMPION"; matches[0].row.append(label); }
        column.style.setProperty("--match-count", pairs.length);
        column.dataset.round=round;
        const root=this.el("dominionRounds");
        const old=root.querySelector(`.dom-column[data-round="${round}"]`);
        if(old) old.replaceWith(column); else root.append(column);
        if(!placeholder) this.rounds.push(matches);
        return matches;
    },
    makeRound(pairs, round) {
        return this.buildColumn(pairs,round);
    },
    drawLinks() {
        if (!this.el("domBracket").open) return;
        const root = this.el("dominionRounds"), svg = this.el("domLinks"), base = root.getBoundingClientRect();
        svg.setAttribute("width",root.offsetWidth); svg.setAttribute("height",root.offsetHeight); svg.replaceChildren();
        const line = (a,b,cls,progress = 1) => {
            const x=a.getBoundingClientRect(), y=b.getBoundingClientRect();
            const sx = base.width / root.offsetWidth || 1, sy = base.height / root.offsetHeight || 1;
            const x1=(x.right-base.left)/sx, y1=(x.top+x.height/2-base.top)/sy, x2=(y.left-base.left)/sx, y2=(y.top+y.height/2-base.top)/sy;
            const mid=(x1+x2)/2; const p=document.createElementNS("http://www.w3.org/2000/svg","path");
            p.setAttribute("d",`M${x1} ${y1} H${mid} V${y2} H${x2}`); p.setAttribute("class",cls); svg.append(p);
            if (cls && progress < 1) {
                const length = p.getTotalLength();
                p.style.strokeDasharray = `${length} ${length}`;
                p.style.strokeDashoffset = String(length * (1 - progress));
            }
        };
        const columns = [...root.querySelectorAll(".dom-column")];
        columns.forEach((column,r) => {
            const rows = [...column.querySelectorAll(".dom-bracket-match")];
            const next = columns[r+1];
            const nextRows = next ? [...next.querySelectorAll(".dom-bracket-match")] : [];
            rows.forEach((row,i) => {
                const cards = row.querySelectorAll(".dom-entry");
                const m = this.rounds[r]?.[i];
                const cls = m?.winner ? (m.winner.wild ? "lit gold" : "lit") : "";
                const phase = m?.visualPhase ?? 0;
                const progress = m?.visualProgress ?? 1;
                for(let j=0;j<2;j++) line(cards[j],cards[2],m?.winner && (m.merged || m.winner===m.pair[j] || (m.winner.wild && m.pair[j].wild)) && phase>=1 ? cls : "", phase===1 ? progress : 1);
                const target = nextRows[Math.floor(i/2)]?.querySelectorAll(".dom-entry")[i%2];
                if(target) line(cards[2],target,phase>=2 ? cls : "", phase===2 ? progress : 1);
            });
        });
    },
    async animateAdvancement(m, round, i, final) {
        const winner = m.winner;
        const status = this.el("domBracketStatus");
        const reveal = card => {
            if (!card) return;
            card.textContent = winner.title;
            card.classList.add("winner");
            card.classList.toggle("wild", !!winner.wild);
        };
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const travel = async (phase, duration) => {
            m.visualPhase = phase; m.visualProgress = 0;
            const start = performance.now();
            await new Promise((resolve,reject) => {
                const frame = now => {
                    if (this.abortRequested) { reject(new Error("DOMINION_CEASEFIRE")); return; }
                    m.visualProgress = reduced ? 1 : Math.min(1, (now-start)/duration);
                    this.drawLinks();
                    if (m.visualProgress < 1) requestAnimationFrame(frame); else resolve();
                };
                requestAnimationFrame(frame);
            });
        };
        m.visualPhase = 0;
        status.textContent = "ADVANCEMENT IN PROGRESS";
        this.open();
        if (!reduced) await this.delay(200);
        m.cards.forEach((el,j)=>el.classList.add((m.merged || m.pair[j]===winner || (winner.wild && m.pair[j].wild))?"winner":"loser"));
        m.row.classList.remove("current");
        await travel(1,600);
        reveal(m.out);
        const nextColumn = this.el("dominionRounds").querySelector(`.dom-column[data-round="${round+1}"]`);
        const nextCard = nextColumn?.querySelectorAll(".dom-bracket-match")[Math.floor(i/2)]?.querySelectorAll(".dom-entry")[i%2];
        if (nextCard) {
            await travel(2,800);
            reveal(nextCard);
        }
        await this.waitConfirmation();
        m.visualPhase = 3; m.visualProgress = 1;
        this.drawLinks();
        if (!reduced) await this.delay(400);
        status.textContent = final ? "CHAMPION CONFIRMED" : "ADVANCEMENT CONFIRMED";
    },
    hideMatch() {
        const display = this.el("domMatchDisplay");
        display.hidden = true; display.replaceChildren();
        document.body.classList.remove("dom-display-active", "dom-victory-active", "dom-victory-final");
    },
    showMatch(entries, final = false) {
        const display = this.el("domMatchDisplay");
        display.replaceChildren();
        const victory = entries.length === 1;
        display.classList.toggle("dom-single-winner", victory);
        document.body.classList.toggle("dom-victory-active", victory);
        document.body.classList.toggle("dom-victory-final", victory && final);
        entries.forEach((entry, i) => {
            if (i) {
                const vs = document.createElement("div"); vs.className = "dom-match-vs"; vs.textContent = "VS"; display.append(vs);
            }
            const target = document.createElement("div"); target.className = "dom-match-target" + (entry.wild ? " wild" : "");
            const label = document.createElement("div"); label.className = "dom-match-label"; label.textContent = victory ? (final ? "GRAND CHAMPION" : "MATCH WINNER") : `TARGET 0${i+1}`;
            const name = document.createElement("div"); name.className = "dom-match-name"; name.textContent = entry.title;
            if (victory) {
                const top = document.createElement("div"); top.className = "dom-victory-kicker"; top.textContent = final ? "GRAND FINAL COMPLETE" : "MATCH COMPLETE";
                target.append(top);
            }
            target.append(label, name);
            if (victory) {
                const footer = document.createElement("div"); footer.className = "dom-victory-footer"; footer.textContent = final ? "CHAMPION CONFIRMED" : "ADVANCEMENT CONFIRMED";
                target.append(footer);
            }
            if (entries.length > 1) { const probability = document.createElement("div"); probability.className = "dom-match-probability"; probability.textContent = "50.00%"; target.append(probability); }
            display.append(target);
        });
        display.hidden = false; document.body.classList.add("dom-display-active");
        this.fitMatch();
    },
    fitMatch() {
        const display = this.el("domMatchDisplay"); if (display.hidden) return;
        display.querySelectorAll(".dom-match-name").forEach(name => {
            name.style.fontSize = "";
            name.style.whiteSpace = "normal";
            const victory = display.classList.contains("dom-single-winner");
            let size = parseFloat(getComputedStyle(name).fontSize);
            const minimum = Math.min(size, victory ? 22 : 16);
            const target = name.parentElement;
            const gap = parseFloat(getComputedStyle(target).rowGap) || 0;
            const siblings = [...target.children].filter(el => el !== name);
            const available = target.clientHeight - siblings.reduce((sum, el) => sum + el.offsetHeight, 0) - gap * siblings.length;
            const budget = Math.max(1, available);
            while ((name.scrollHeight > budget + 1 || name.scrollWidth > name.clientWidth + 1) && size > minimum) {
                size = Math.max(minimum, size - 1);
                name.style.fontSize = `${size}px`;
            }
            name.title = name.textContent;
        });
    },
    decision() {
        this.checkAbort();
        const panel = this.el("dominionChoice"); panel.replaceChildren(); panel.hidden = false;
        const heading = document.createElement("h3"); heading.textContent = "REMATCH DETECTED — OPERATOR DECISION REQUIRED"; panel.append(heading);
        return new Promise((resolve,reject) => {
            this.abortWait = reject;
            for (const [label,value] of [["REMATCH — 再戦",true],["SURRENDER — 勝利権を譲る",false]]) {
                const b = document.createElement("button"); b.type="button"; b.className="dom-choice-confirm"; b.textContent=label;
                b.onclick=()=>{panel.hidden=true; panel.replaceChildren(); this.abortWait=null; resolve(value);}; panel.append(b);
            }
        });
    },
    async battle(pair) {
        this.showMatch(pair);
        await this.waitButton("domExecute","EXECUTE MATCH",900);
        this.close(); this.hideMatch(); setRingMode("scan"); Sound.play("scan_loop"); setSystemMessage("TARGET ACQUISITION..."); await this.delay(1000);
        const winner=this.pick(pair); Sound.stop("scan_loop"); Sound.play("lock"); setRingMode("lock"); return winner;
    },
    async run() {
        this.checkAbort();
        this.running = true; this.paused = false; this.syncAuto();
        const originals = App.entries.slice();
        let survivors = originals.slice(), round = 0;
        const previousWild = new Set();
        this.prepareChart(originals.length);
        this.el("dominionPanel").hidden = false; document.body.classList.add("dom-match-active");
        while (survivors.length > 1) {
            round++; const pairs = this.pairs(survivors, Math.random, round === 1); const final = pairs.length === 1;
            if (survivors.length % 2) Terminal.system("WILD CARD INSERTED");
            const matches = this.makeRound(pairs,round); survivors = [];
            for (const [i,m] of matches.entries()) {
                m.row.classList.add("current"); setAppState("SCAN"); setRingMode("idle");
                const label = `${final ? "GRAND FINAL" : "ROUND " + round} / MATCH ${i+1} OF ${matches.length}`;
                this.status(label); this.el("domBracketStatus").textContent = label;
                this.showMatch(m.pair);
                Terminal.ai(`${m.pair[0].title} VS ${m.pair[1].title}`);
                const wilds=m.pair.filter(e=>e.wild), challenger=m.pair.find(e=>!e.wild);
                let winner;
                if (wilds.length===2) {
                    m.merged=true;
                    const total = wilds.reduce((n,e)=>n+(e.count||1),0);
                    winner=this.wild(total);
                    if (total >= WILD_CARD_MAX_STACK) {
                        this.status("AUTHORITY LIMIT — MAXIMUM CAPACITY REACHED");
                        Terminal.system("AUTHORITY LIMIT : "+winner.title);
                        await this.delay(1200);
                    }
                    this.status("AUTHORITY MERGED"); Terminal.system("AUTHORITY MERGED : "+winner.title); await this.delay(900);
                } else if (wilds.length===1) {
                    const fight=!previousWild.has(challenger) || await this.decision();
                    if (!fight) { winner=challenger; Terminal.system("WILD CARD SURRENDER"); }
                    else { winner=await this.battle(m.pair); }
                    if (winner===challenger) previousWild.add(challenger);
                } else {
                    winner=await this.battle(m.pair); previousWild.delete(winner);
                }
                survivors.push(winner); m.winner=winner;
                this.status(final ? "GRAND CHAMPION" : "MATCH WINNER"); this.showMatch([winner], final);
                Terminal.result(`MATCH WINNER : ${winner.title}`); await this.delay(final ? 3500 : 2500);
                await this.animateAdvancement(m, round, i, final);
                await this.waitButton("domNext",final?"VIEW RESULT":"NEXT MATCH",3000);
            }
        }
        this.hideMatch();
        document.body.classList.remove("dom-match-active"); this.el("dominionPanel").hidden=true;
        this.running = false; this.paused = false; this.syncAuto();
        let winner = survivors[0];
        if (winner.wild) {
            this.authority = true; document.body.classList.add("dominion-authority");
            this.el("dominionPanel").hidden=false;
            this.status("AUTHORITY TRANSFERRED"); Terminal.system("WILD CARD WINS — AUTHORITY TRANSFERRED");
            const chosen = await this.choose(originals, winner.count||1);
            winner = chosen[0]; this.selectedTargets=chosen; this.el("dominionPanel").hidden=true;
            Terminal.result(`OPERATOR SELECTION : ${winner.title}`);
        }
        App.selectedEntry = winner; App.selectedIndex = App.entries.indexOf(winner);
    },
    choose(entries, count=1) {
        this.checkAbort();
        const limit=Math.min(count,WILD_CARD_MAX_SELECTION,entries.length);
        const panel = this.el("dominionChoice"); panel.replaceChildren(); panel.hidden = false;
        const heading = document.createElement("h3"); heading.textContent = "WILD CARD WINS — 判断はあなたに委ねられた。";
        const hint = document.createElement("p"); hint.className = "dom-choice-hint"; hint.textContent = `SELECTED : 0 / ${limit}`;
        const list = document.createElement("div"); list.className = "dom-choice-list"; list.setAttribute("role", "group"); list.setAttribute("aria-label", "最終選定作品");
        const button = document.createElement("button"); button.type = "button"; button.className = "dom-choice-confirm"; button.textContent = "CONFIRM SELECTION"; button.disabled = true;
        const selected = new Set();
        const cards = entries.map((entry, i) => {
            const card = document.createElement("button"); card.type = "button"; card.className = "movieCard dom-choice-card"; card.setAttribute("aria-pressed", "false");
            const title = document.createElement("div"); title.className = "movieTitle"; title.textContent = "◆ " + entry.title;
            const status = document.createElement("div"); status.className = "movieStatus"; status.textContent = `ID : ${formatId(i)} / STATUS : AVAILABLE`;
            const bar = document.createElement("div"); bar.className = "movieBar";
            card.append(title, status, bar); list.append(card);
            card.addEventListener("click", () => {
                if(selected.has(entry)) selected.delete(entry); else if(selected.size<limit) selected.add(entry);
                cards.forEach((c,j) => c.setAttribute("aria-pressed", String(selected.has(entries[j]))));
                hint.textContent = `SELECTED : ${selected.size} / ${limit}`; button.disabled = !selected.size;
            });
            return card;
        });
        panel.append(heading, hint, list, button);
        return new Promise((resolve,reject) => { this.abortWait=reject; button.addEventListener("click", () => {
            if (!selected.size) return;
            button.disabled = true; cards.forEach(c => c.disabled = true); panel.hidden = true; this.abortWait=null; resolve([...selected]);
        }); });
    }
};
