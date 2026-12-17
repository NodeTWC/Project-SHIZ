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
    probability(pair) {
        if (!!pair[0].wild === !!pair[1].wild) return 0.5;
        const wild = pair.find(e => e.wild);
        const chance = (50 + 10 * (Math.max(1, Math.min(3, wild.count || 1)) - 1)) / 100;
        return pair[0].wild ? chance : 1 - chance;
    },
    pick(pair, random = Math.random) { return pair[random() < this.probability(pair) ? 0 : 1]; },
    recordFinalLoss(pair, winner) {
        const wild = pair.find(e => e.wild);
        if (wild && !winner.wild) this.pendingReserve = Math.max(0, (wild.count || 1) - 1);
    },
    reserve: 0,
    clampReserve(n) { return Math.max(0, Math.min(RESERVE_STACK_MAX, Math.trunc(Number(n)||0))); },
    saveReserve(n, reason) {
        this.reserve=this.clampReserve(n);
        try { localStorage.setItem("arcs_reserve_v1",String(this.reserve)); } catch(e) { Terminal.warn("RESERVE STORAGE UNAVAILABLE"); }
        Terminal.system(`${reason} — RESERVE ${this.reserve}/${RESERVE_STACK_MAX}`); this.syncReserve();
    },
    syncReserve() {
        const box=this.el("domReserve"); box.hidden=!this.active;
        this.el("domReserveCount").textContent=`${this.reserve} / ${RESERVE_STACK_MAX}`;
        this.el("domReserveMinus").disabled=App.isRunning||!this.reserve;
        this.el("domReservePlus").disabled=App.isRunning||this.reserve>=RESERVE_STACK_MAX;
    },
    // The challenge is an independent, single 50/50 draw, regardless of
    // the number of stacks spent. Ordinary Wild Card match odds are unchanged.
    resolveReserveChallenge(count, random = Math.random) {
        if(!Number.isInteger(count)||count<1||count>Math.min(RESERVE_CHALLENGE_MAX,this.reserve))throw new Error("INVALID RESERVE CHALLENGE");
        this.saveReserve(this.reserve-count,"RESERVE CHALLENGE — STACK SPENT");
        return {count,won:random()<0.5};
    },
    async challengeChampion(champion) {
        if(champion.wild||!this.reserve)return {count:0,won:false,attempts:0,spent:0};
        this.checkAbort();
        const dialog=this.el("domReserveDialog"), target=this.el("domReserveChampion"),
            wild=this.el("domReserveWild"), status=this.el("domReserveStatus"), balance=this.el("domReserveBalance"),
            actions=this.el("domReserveActions"), one=this.el("domReserveOne"), two=this.el("domReserveTwo"),
            skip=this.el("domReserveSkip"), proceed=this.el("domReserveProceed"), title=this.el("domReserveTitle");
        let attempts=0, spent=0, last={count:0,won:false};
        const summary=()=>({count:last.count,won:last.won,attempts,spent});
        const updateBalance=()=>{balance.textContent=`RESERVE STACK : ${this.reserve} / ${RESERVE_STACK_MAX} / ATTEMPTS : ${attempts}`;};
        title.textContent="RESERVE CHALLENGE";
        target.textContent=champion.title; wild.textContent="WILD CARD";
        actions.hidden=true;proceed.hidden=true;
        dialog.showModal();
        try {
            // Each defeat leads to a fresh, optional decision against the same champion.
            // No stack is charged until the operator chooses another challenge.
            while(this.reserve>0){
                this.checkAbort();
                const available=this.reserve, retry=attempts>0;
                dialog.dataset.phase=retry?"retry":"decision";
                title.textContent=retry?"CHAMPION DEFENDED":"RESERVE CHALLENGE";
                status.textContent=retry?"WILD CARD敗北。残りのスタックで再戦しますか？":"優勝作品に挑戦しますか？";
                if(!retry)wild.textContent="WILD CARD";
                updateBalance();
                const actionLabel=retry?"RECHALLENGE":"CHALLENGE";
                one.innerHTML=`${actionLabel} ×1<span>1スタック消費 / 1作品</span>`;
                two.innerHTML=`${actionLabel} ×2<span>2スタック消費 / 2作品</span>`;
                skip.innerHTML=retry?"KEEP CHAMPION<span>再戦せず残りのスタックを温存</span>":"KEEP CHAMPION<span>挑戦せずスタックを温存</span>";
                one.disabled=false;two.disabled=available<2;two.hidden=available<2;skip.disabled=false;
                actions.hidden=false;proceed.hidden=true;proceed.disabled=false;
                skip.focus();
                const count=await new Promise((resolve,reject)=>{
                    let settled=false;
                    this.abortWait=reject;
                    const finish=n=>{
                        if(settled||this.abortRequested||n>available)return;
                        settled=true;one.disabled=two.disabled=skip.disabled=true;
                        dialog.oncancel=e=>e.preventDefault();
                        this.abortWait=null;resolve(n);
                    };
                    one.onclick=()=>finish(1);two.onclick=()=>finish(2);skip.onclick=()=>finish(0);
                    dialog.oncancel=e=>{e.preventDefault();finish(0);};
                });
                this.checkAbort();
                if(!count){
                    Terminal.system(retry?"RESERVE RECHALLENGE DECLINED — CHAMPION CONFIRMED":"RESERVE CHALLENGE DECLINED — CHAMPION CONFIRMED");
                    return summary();
                }
                // Exactly one independent 50/50 draw per paid attempt.
                last=this.resolveReserveChallenge(count);attempts++;spent+=count;
                actions.hidden=true;dialog.dataset.phase="battle";title.textContent=`RESERVE CHALLENGE // ${attempts}`;
                wild.textContent=`WILD CARD ×${count}`;
                status.textContent=`STACK −${count} / TARGET ACQUISITION...`;
                updateBalance();
                this.el("domBracketStatus").textContent=`RESERVE CHALLENGE ${attempts} — 50% / 50%`;
                Terminal.ai(`RESERVE CHALLENGE ${attempts} : ${champion.title} VS WILD CARD ×${count} (50:50)`);
                Sound.play("scan_loop");
                try { await this.delay(1400); } finally { Sound.stop("scan_loop"); }
                this.checkAbort();
                dialog.dataset.phase=last.won?"wild-win":"champion-win";
                title.textContent=last.won?"WILD CARD WINS":"CHAMPION DEFENDED";
                Terminal.result(last.won?`RESERVE CHALLENGE WON — ${count} SELECTION(S)`:`CHAMPION DEFENDED : ${champion.title}`);
                Sound.play("lock");
                if(!last.won&&this.reserve>0)continue;
                // Victory ends the challenge series; remaining stacks are banked.
                // A defeat with zero reserves also ends the series.
                status.textContent=last.won?`${count}作品の選定権を獲得。残りのスタックは温存されます。`:"優勝作品の勝利。スタックを使い切りました。";
                proceed.textContent=last.won?"SELECT ENTRIES":"VIEW RESULT";
                proceed.hidden=false;proceed.disabled=false;proceed.focus();
                await new Promise((resolve,reject)=>{
                    this.abortWait=reject;
                    proceed.onclick=()=>{if(proceed.disabled||this.abortRequested)return;proceed.disabled=true;this.abortWait=null;resolve();};
                });
                this.checkAbort();
                return summary();
            }
            return summary();
        } finally {
            dialog.oncancel=null;one.onclick=null;two.onclick=null;skip.onclick=null;proceed.onclick=null;
            this.abortWait=null;dialog.close();delete dialog.dataset.phase;
        }
    },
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
    fast() { return this.el("domProgress").dataset.value === "fast"; },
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
        if (!this.active || !["manual", "auto", "fast"].includes(value)) return;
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
        try {
            const stored=localStorage.getItem("arcs_reserve_v1");
            this.reserve=this.clampReserve(stored);
            // Migrate older 4/5-stack balances to the new 3-stack cap.
            if(stored!==null&&stored!==String(this.reserve))localStorage.setItem("arcs_reserve_v1",String(this.reserve));
        } catch(e) {}
        this.el("domReserveMinus").onclick=()=>{if(!App.isRunning&&this.reserve>0)this.saveReserve(this.reserve-1,"MANUAL ADJUSTMENT");};
        this.el("domReservePlus").onclick=()=>{if(!App.isRunning&&this.reserve<RESERVE_STACK_MAX)this.saveReserve(this.reserve+1,"MANUAL ADJUSTMENT");};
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
        this.syncReserve();
        this.syncAuto();
        this.el("bracketToggle").hidden = !this.active;
        this.el("domProgressLabel").hidden = !this.active;
        this.syncProgress(this.el("domProgress").dataset.value);
    },
    clear() {
        this.abortRequested = false; this.confirming = false; this.abortWait = null; this.syncAbort(false);
        this.el("domAbortDialog").close();
        this.el("domReserveDialog").close();
        this.challengeSummary="";
        this.selectedTargets=[]; this.running = false; this.paused = false; this.syncAuto();
        this.hideMatch();
        if (this.gate) clearTimeout(this.gate.timer);
        this.gate = null; this.fastBatch = false; this.el("domClose").disabled=false;
        this.authority = false; this.advancing = false; this.pending = null; this.rounds = [];
        document.body.classList.remove("dominion-authority", "dom-match-active");
        this.el("dominionPanel").hidden = true;
        this.el("domExecute").hidden = true; this.el("domNext").hidden = true;
        this.el("domBracket").close();
        this.el("dominionRounds").querySelectorAll(".dom-column, .dom-mirror-label").forEach(e => e.remove());
        this.el("domLinks").replaceChildren(); this.pathCache=new Map();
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
        const scale = Math.min(viewport.clientWidth / w, viewport.clientHeight / h);
        root.style.transform = `translate(${(viewport.clientWidth-w*scale)/2}px, ${(viewport.clientHeight-h*scale)/2}px) scale(${scale})`;
        this.el("domSaveChart").disabled = !root.querySelector(".dom-column") || !!this.savingChart;
    },
    async saveChart(archive = false) {
        const root = this.el(archive?"domArchiveRounds":"dominionRounds"), button = this.el(archive?"domArchiveSave":"domSaveChart");
        if (this.savingChart || !root?.querySelector(".dom-column")) return;
        if (typeof html2canvas === "undefined") { alert("画像保存機能を読み込めませんでした。"); return; }
        this.savingChart = true; button.disabled = true; button.textContent = "SAVING...";
        let stage;
        try {
            if(!archive)this.drawLinks();
            const w = root.offsetWidth, h = root.offsetHeight;
            stage = document.createElement("div");
            Object.assign(stage.style,{position:"fixed",left:"-100000px",top:"0",width:`${w}px`,background:"#100b10",color:"#ff999f",pointerEvents:"none"});
            const heading = document.createElement("div");
            heading.textContent = "A.R.C.S. // DOMINION MODE — "+(archive?"TOURNAMENT ARCHIVE":"TOURNAMENT CHART");
            Object.assign(heading.style,{padding:"20px 24px",fontSize:"22px",fontWeight:"bold",color:"#ff626c"});
            const copy = root.cloneNode(true);
            Object.assign(copy.style,{position:"relative",left:"0",top:"0",transform:"none",width:`${w}px`,height:`${h}px`,minWidth:"0"});
            stage.append(heading);
            if(archive || this.challengeSummary){
                const summary=document.createElement("div");
                summary.textContent=archive?TournamentArchive.status:this.el("domBracketStatus").textContent;
                Object.assign(summary.style,{padding:"0 24px 12px",fontSize:"16px",color:"#B7BEC5",overflowWrap:"anywhere"});
                stage.append(summary);
            }
            stage.append(copy); document.body.append(stage);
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
        finally { stage?.remove(); this.savingChart=false; button.textContent="SAVE PNG"; if(archive){button.disabled=false;}else this.fitChart(); }
    },
    scheduleLinks() {
        if (!this.el("domBracket").open || this.linkFrame) return;
        this.linkFrame = requestAnimationFrame(() => {
            this.linkFrame = 0; this.fitChart(); this.drawLinks();
        });
    },
    close() { if (!this.fastBatch) this.el("domBracket").close(); },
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
        el.textContent = text ?? entry?.title ?? ""; el.title=el.textContent; return el;
    },
    prepareChart(count) {
        const root = this.el("dominionRounds");
        root.querySelectorAll(".dom-column,.dom-mirror-label").forEach(e=>e.remove()); this.el("domLinks").replaceChildren();
        this.routes=[]; this.orders=[]; this.pathCache=new Map();
        let weights=Array(count).fill(1); const plan=[];
        for(let r=1;weights.length>1;r++){
            const order=weights.map((_,i)=>i);
            if(r>1){
                order.sort((a,b)=>weights[b]-weights[a]||a-b);
                const lone=order.length%2?order.shift():null, arranged=[];
                while(order.length)arranged.push(order.shift(),order.pop());
                if(lone!==null)arranged.push(lone);order.push(...arranged);
            }
            if(r>1){this.routes[r-2]=[];order.forEach((old,slot)=>{this.routes[r-2][old]=slot;});}
            this.orders[r-1]=order;
            const ordered=order.map(i=>weights[i]);
            const slots=order.map(()=>null);
            if(ordered.length%2){ordered.push(1);slots.push(this.wild());}
            weights=Array.from({length:ordered.length/2},(_,i)=>ordered[2*i]+ordered[2*i+1]);
            plan.push(Array.from({length:weights.length},(_,i)=>slots.slice(i*2,i*2+2)));
        }
        this.totalRounds=plan.length;
        plan.forEach((slots,i)=>this.buildColumn(slots,i+1,true));
        // Lay out the completed mirrored tree once.
        this.layoutChart();
    },
    buildColumn(pairs, round, placeholder=false) {
        const column = document.createElement("div"); column.className = "dom-column";
        const h = document.createElement("h3"); h.textContent = round === this.totalRounds ? "GRAND FINAL" : `ROUND ${String(round).padStart(2,"0")}`; column.append(h);
        const matches = pairs.map((pair,i) => {
            const row = document.createElement("div"); row.className = "dom-bracket-match";
            const label = document.createElement("small"); label.textContent = `MATCH ${i+1}`;
            const cards = pair.map(e => this.node(e)); const out = this.node(null); out.classList.add("dom-output");
            row.append(label,cards[0],cards[1],out); column.append(row); return {pair,row,cards,out,winner:null};
        });
        if(round===this.totalRounds) { const label=document.createElement("span"); label.className="dom-champion-label"; label.textContent="CHAMPION"; matches[0].row.append(label); }
        column.style.setProperty("--match-count", pairs.length);
        column.dataset.round=round;
        const root=this.el("dominionRounds");
        const old=root.querySelector(`.dom-column[data-round="${round}"]`);
        if(old) old.replaceWith(column); else root.append(column);
        if(!placeholder) this.rounds.push(matches);
        return matches;
    },
    makeRound(pairs, round) {
        const col=this.el("dominionRounds").querySelector(`.dom-column[data-round="${round}"]`);
        const matches=[...col.querySelectorAll(".dom-bracket-match")].map((row,i)=>{
            const [a,b,out]=row.querySelectorAll(".dom-entry"), cards=[a,b];
            cards.forEach((c,j)=>{c.textContent=pairs[i][j].title;c.title=c.textContent;c.classList.toggle("wild",!!pairs[i][j].wild);});
            return {pair:pairs[i],row,cards,out,winner:null};
        });
        this.rounds.push(matches); return matches;
    },
    layoutChart() {
        const root=this.el("dominionRounds"), cols=[...root.querySelectorAll(".dom-column")];
        if (!cols.length) return;
        const rows=cols.map(c=>[...c.querySelectorAll(".dom-bracket-match")]);
        const depth=rows.length, pitch=48, cardW=126, step=150, finalGap=158;
        const treeDepth=depth;
        const center=(treeDepth-1)*step+finalGap+cardW/2+12;
        const placements=[], counters=[0,0];
        const source=(r,slot)=>this.routes[r-1]?.indexOf(slot) ?? -1;
        const walk=(r,i,side)=>{
            const cards=[...rows[r][i].querySelectorAll(".dom-entry")];
            const ys=[0,1].map(j=>{const prev=source(r,i*2+j);return r>0&&prev>=0?walk(r-1,prev,side):counters[side]++*pitch;});
            const x=center+(side===0?-1:1)*(finalGap+(treeDepth-1-r)*step);
            cards.slice(0,2).forEach((c,j)=>placements.push({c,side,x,y:ys[j]}));
            cards[2].style.display="none";
            return (ys[0]+ys[1])/2;
        };
        const fc=[...rows[depth-1][0].querySelectorAll(".dom-entry")];
        for(let side=0;side<2;side++){
            const prev=source(depth-1,side);
            const y=depth>1&&prev>=0?walk(depth-2,prev,side):counters[side]++*pitch;
            placements.push({c:fc[side],side,x:center+(side===0?-finalGap:finalGap),y});
        }
        const max=Math.max(...counters,1), treeHeight=max*pitch+56, height=treeHeight;
        root.querySelectorAll(".dom-mirror-label").forEach(e=>e.remove());
        const label=(text,x)=>{const e=document.createElement("div");e.className="dom-mirror-label";e.textContent=text;e.style.left=`${x}px`;root.append(e);};
        for(let r=0;r<treeDepth-1;r++)for(const side of [-1,1])label(`ROUND ${String(r+1).padStart(2,"0")}`,center+side*(finalGap+(treeDepth-1-r)*step));
        label("GRAND FINAL",center);
        // Keep the existing tree and routes; compact natural Wild Card slots.
        const byCard=new Map();
        for(const p of placements){
            p.top=fc.includes(p.c)?height/2-19:(counters[p.side]>1 ? 32+p.y*(treeHeight-82)/((counters[p.side]-1)*pitch) : treeHeight/2-19);
            byCard.set(p.c,p);
        }
        const clearance=48; // 38px card plus 10px separation
        for(let r=1;r<treeDepth-1;r++){
            rows[r].forEach((row,i)=>{
                const cards=[...row.querySelectorAll(".dom-entry")];
                for(let j=0;j<2;j++){
                    if(source(r,i*2+j)>=0 || !cards[j].classList.contains("wild")) continue;
                    const p=byCard.get(cards[j]), mate=byCard.get(cards[1-j]);
                    if(!p||!mate) continue;
                    // Preserve vertical order in this column, so unrelated branches
                    // cannot be crossed by the shortened incoming connector.
                    const peers=placements.filter(q=>q!==p&&q.x===p.x);
                    const above=peers.filter(q=>q.top<p.top).map(q=>q.top+clearance);
                    const below=peers.filter(q=>q.top>p.top).map(q=>q.top-clearance);
                    const lo=Math.max(32,...above), hi=Math.min(treeHeight-50,...below);
                    const desired=mate.top+(p.top>=mate.top?clearance:-clearance);
                    if(lo<=hi) p.top=Math.max(lo,Math.min(hi,desired));
                }
            });
        }
        for(const {c,side,x,top} of placements){c.dataset.side=side===0?"left":"right";Object.assign(c.style,{left:`${x-cardW/2}px`,top:`${top}px`});}
        fc[2].dataset.side="center";Object.assign(fc[2].style,{left:`${center-80}px`,top:`${height/2-36}px`});
        root.style.width=`${center*2}px`;root.style.height=`${height}px`;
        this.fitChart();this.scheduleLinks();
    },
    nextCard(round,i){
        const slot=this.routes[round-1]?.[i]; if(slot===undefined)return null;
        return this.el("dominionRounds").querySelector(`.dom-column[data-round="${round+1}"]`)?.querySelectorAll(".dom-bracket-match")[Math.floor(slot/2)]?.querySelectorAll(".dom-entry")[slot%2];
    },
    drawLinks() {
        if (!this.el("domBracket").open) return;
        const root = this.el("dominionRounds"), svg = this.el("domLinks"), base = root.getBoundingClientRect();
        svg.setAttribute("width",root.offsetWidth); svg.setAttribute("height",root.offsetHeight); 
        const line = (a,b,cls,progress = 1,key) => {
            const x=a.getBoundingClientRect(), y=b.getBoundingClientRect();
            const sx = base.width / root.offsetWidth || 1, sy = base.height / root.offsetHeight || 1;
            const right = x.left < y.left;
            const x1=((right?x.right:x.left)-base.left)/sx, y1=(x.top+x.height/2-base.top)/sy, x2=((right?y.left:y.right)-base.left)/sx, y2=(y.top+y.height/2-base.top)/sy;
            const mid=(x1+x2)/2; const p=this.pathCache.get(key)||document.createElementNS("http://www.w3.org/2000/svg","path");
            if(!this.pathCache.has(key)){this.pathCache.set(key,p);svg.append(p);}
            p.setAttribute("d",`M${x1} ${y1} H${mid} V${y2} H${x2}`); if(p.getAttribute("class")!==cls){p.setAttribute("class",cls);if(cls)svg.append(p);}
            if (cls && progress < 1) {
                const length = p.getTotalLength();
                p.style.strokeDasharray = `${length} ${length}`;
                p.style.strokeDashoffset = String(length * (1 - progress));
            } else {p.style.strokeDasharray="";p.style.strokeDashoffset="";}
        };
        const columns = [...root.querySelectorAll(".dom-column")];
        columns.forEach((column,r) => {
            const rows = [...column.querySelectorAll(".dom-bracket-match")];
            rows.forEach((row,i) => {
                const cards = row.querySelectorAll(".dom-entry");
                const m = this.rounds[r]?.[i];
                const cls = m?.winner ? (m.winner.wild ? "lit wild-path" : "lit") : "";
                const phase = m?.visualPhase ?? 0;
                const progress = m?.visualProgress ?? 1;
                const target=this.nextCard(r+1,i)||cards[2];
                for(let j=0;j<2;j++) line(cards[j],target,m?.winner && (m.merged || m.winner===m.pair[j] || (m.winner.wild && m.pair[j].wild)) && phase>=1 ? cls : "", phase===1 ? progress : 1,`${r}:${i}:${j}`);
            });
        });
    },
    async animateAdvancement(m, round, i, final) {
        const winner = m.winner;
        const status = this.el("domBracketStatus");
        const reveal = card => {
            if (!card) return;
            card.textContent = winner.title; card.title=winner.title;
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
        const nextCard = this.nextCard(round,i);
        if (nextCard) {
            await this.delay(150);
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
            if (entries.length > 1) { const probability = document.createElement("div"); probability.className = "dom-match-probability"; probability.textContent = ((i === 0 ? this.probability(entries) : 1-this.probability(entries))*100).toFixed(0)+"%"; target.append(probability); }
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
    decision(pair) {
        this.checkAbort();
        const panel = this.el("dominionChoice"); panel.replaceChildren(); panel.hidden = false;
        const heading = document.createElement("h3"); heading.textContent = "REMATCH DETECTED — OPERATOR DECISION REQUIRED"; panel.append(heading); if(pair){const p=document.createElement("p");p.textContent=pair.map(e=>e.title).join(" VS ");panel.append(p);}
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
    async chartChoice(fn){
        const panel=this.el("dominionChoice"), parent=panel.parentNode;
        this.el("domBracket").append(panel);panel.classList.add("chart-choice");
        try{return await fn();}finally{panel.hidden=true;panel.classList.remove("chart-choice");parent.append(panel);}
    },
    async fastRound(matches, start, round, final, previousWild, survivors) {
        this.fastBatch=true; this.el("domClose").disabled=true; this.hideMatch(); if(!this.el("domBracket").open)this.open();
        const batch=matches.slice(start), status=this.el("domBracketStatus");
        try {
            while(this.paused && !this.manual()) await this.delay(80);
            status.textContent=`ROUND ${round} — TARGET LOCK`;
            for(const m of batch) m.row.classList.add("current");
            await this.delay(800);
            for(const m of batch) {
                const wilds=m.pair.filter(e=>e.wild), challenger=m.pair.find(e=>!e.wild);
                let winner;
                if(wilds.length===2) { m.merged=true; winner=this.wild(wilds.reduce((n,e)=>n+(e.count||1),0)); Terminal.system("AUTHORITY MERGED : "+winner.title); }
                else if(wilds.length===1) {
                    winner=this.pick(m.pair);
                    if(final)this.recordFinalLoss(m.pair,winner);
                    Terminal.system(`STACK ADVANTAGE — ${Math.round(this.probability(m.pair)*100)}:${Math.round((1-this.probability(m.pair))*100)}`);
                } else { winner=this.pick(m.pair); previousWild.delete(winner); }
                m.winner=winner; survivors.push(winner); Terminal.result(`MATCH WINNER : ${winner.title}`);
            }
            await this.waitConfirmation();
            for(const m of batch) { m.row.classList.remove("current"); m.cards.forEach((c,j)=>c.classList.add(m.merged||m.pair[j]===m.winner||(m.winner.wild&&m.pair[j].wild)?"winner":"loser")); }
            const reveal=(c,w)=>{if(c){c.textContent=w.title;c.title=w.title;c.classList.add("winner");c.classList.toggle("wild",!!w.wild);}};
            const travel=async(phase,duration)=>{
                const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                const begin=performance.now();
                await new Promise((resolve,reject)=>{const frame=now=>{if(this.abortRequested){reject(new Error("DOMINION_CEASEFIRE"));return;} const p=reduced?1:Math.min(1,(now-begin)/duration); for(const m of batch){m.visualPhase=phase;m.visualProgress=p;} this.drawLinks(); if(p<1)requestAnimationFrame(frame);else resolve();};requestAnimationFrame(frame);});
                await this.waitConfirmation();
            };
            status.textContent="ADVANCEMENT IN PROGRESS";
            await travel(1,final?1200:650);
            for(const m of batch) reveal(m.out,m.winner);
            if(!final){batch.forEach((m,j)=>reveal(this.nextCard(round,start+j),m.winner));}
            for(const m of batch){m.visualPhase=3;m.visualProgress=1;}
            this.drawLinks();status.textContent=final?"CHAMPION CONFIRMED":`ROUND ${round} COMPLETE`;
            await this.delay(final?1500:500);
            while(this.paused && !this.manual()) {await this.delay(80);}
        } finally {this.fastBatch=this.fast();this.el("domClose").disabled=this.fastBatch;}
    },
    async run() {
        this.checkAbort();
        this.running = true; this.paused = false; this.syncAuto();
        const originals = App.entries.slice();
        let survivors = this.shuffle(originals), round = 0;
        this.pendingReserve=0; this.challengeSummary="";
        const previousWild = new Set();
        this.prepareChart(originals.length);
        this.el("dominionPanel").hidden = false; document.body.classList.add("dom-match-active");
        while (round<this.totalRounds) {
            round++;
            survivors=this.orders[round-1].map(i=>survivors[i]);
            const pairs=this.pairs(survivors,Math.random,false);const final=round===this.totalRounds;
            if (survivors.length % 2) Terminal.system("WILD CARD INSERTED");
            const matches = this.makeRound(pairs,round); survivors = [];
            for (const [i,m] of matches.entries()) {
                if(this.fast()) { await this.fastRound(matches,i,round,final,previousWild,survivors); break; }
                this.fastBatch=false;this.el("domClose").disabled=false;this.close();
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
                    winner=await this.battle(m.pair);
                    if(final)this.recordFinalLoss(m.pair,winner);
                } else {
                    winner=await this.battle(m.pair); previousWild.delete(winner);
                }
                survivors.push(winner); m.winner=winner;
                this.status(final ? "GRAND CHAMPION" : "MATCH WINNER"); this.showMatch([winner], final);
                Terminal.result(`MATCH WINNER : ${winner.title}`); await this.delay(final ? 3500 : 2500);
                await this.animateAdvancement(m, round, i, final);
                await this.waitButton("domNext",final?(!winner.wild&&(this.reserve||this.pendingReserve)?"FINAL CHALLENGE":"VIEW RESULT"):"NEXT MATCH",3000);
            }
        }
        const tournamentChampion=survivors[0];
        // Capture the completed bracket before reset, reward selection or mode transfer.
        TournamentArchive.capture(this.rounds,tournamentChampion);
        const keepChart=this.fastBatch; if(!keepChart)this.close(); this.hideMatch();
        document.body.classList.remove("dom-match-active"); this.el("dominionPanel").hidden=true;
        this.running = false; this.paused = false; this.syncAuto();
        let winner = survivors[0];
        let rewardCount=winner.wild?winner.count||1:0;
        // Recover a natural Wild Card's unused final stack first. It may be
        // saved or used immediately against the completed ordinary champion.
        if(this.pendingReserve&&!winner.wild){
            this.saveReserve(this.reserve+this.pendingReserve,"FINAL LOSS — RESERVE RECOVERY");
            this.pendingReserve=0;
        }
        if(!winner.wild&&this.reserve){
            const challenge=await this.challengeChampion(winner);
            if(challenge.attempts){
                const details=`${challenge.attempts} ATTEMPT(S) / STACK −${challenge.spent}`;
                this.challengeSummary=challenge.won?`RESERVE CHALLENGE — WILD CARD ×${challenge.count} WON / ${details}`:`RESERVE CHALLENGE — CHAMPION DEFENDED / ${details}`;
                this.el("domBracketStatus").textContent=this.challengeSummary;
                if(challenge.won)rewardCount=challenge.count;
            }
        }
        if(rewardCount){
            const rewardLimit=Math.min(rewardCount,WILD_CARD_MAX_SELECTION,originals.length);
            // A Wild Card win no longer clears any unspent reserve.
            this.authority = true; document.body.classList.add("dominion-authority");
            this.el("dominionPanel").hidden=false;
            this.status("AUTHORITY TRANSFERRED"); Terminal.system("WILD CARD WINS — AUTHORITY TRANSFERRED");
            const chooseReward=()=>this.choose(originals,rewardCount,{allowTransfer:!!tournamentChampion.wild});
            const chosen=await (keepChart?this.chartChoice(chooseReward):chooseReward());
            if(chosen?.transferMode){
                // Only a naturally earned Wild Card champion may bank its full
                // stack and transfer the unresolved decision to another mode.
                if(!tournamentChampion.wild||!["justice","queen"].includes(chosen.transferMode))throw new Error("INVALID MODE TRANSFER");
                const before=this.reserve;
                this.saveReserve(before+(tournamentChampion.count||1),"WILD CARD — MODE TRANSFER");
                Terminal.result(`MODE TRANSFER : ${chosen.transferMode.toUpperCase()} MODE / RESERVE +${this.reserve-before}`);
                this.el("dominionPanel").hidden=true;
                this.el("domNext").hidden=true;
                this.fastBatch=false;this.el("domClose").disabled=false;this.close();
                TournamentArchive.setStatus(`CHAMPION : ${tournamentChampion.title} / TRANSFERRED TO ${chosen.transferMode.toUpperCase()} MODE`);
                return {transferMode:chosen.transferMode};
            }
            if(rewardLimit>chosen.length)this.saveReserve(this.reserve+rewardLimit-chosen.length,"REWARD CONVERSION");
            winner = chosen[0]; this.selectedTargets=chosen; this.el("dominionPanel").hidden=true;
            Terminal.result(`OPERATOR SELECTION : ${chosen.map(e=>e.title).join(" / ")}`);
        }
        this.el("domBracketStatus").textContent=this.challengeSummary?
            `CHAMPION : ${tournamentChampion.title} / ${this.challengeSummary} / RESULT : ${this.selectedTargets?.length?this.selectedTargets.map(e=>e.title).join(" / "):winner.title}`:
            "TOURNAMENT COMPLETE — "+(this.selectedTargets?.length?this.selectedTargets.map(e=>e.title).join(" / "):winner.title);
        TournamentArchive.setStatus(this.challengeSummary?this.el("domBracketStatus").textContent:
            `CHAMPION : ${tournamentChampion.title}${tournamentChampion.wild?" / RESULT : "+this.selectedTargets.map(e=>e.title).join(" / "):""}`);
        if(keepChart){
            const button=this.el("domNext");button.textContent="VIEW RESULT";button.hidden=false;
            await new Promise((resolve,reject)=>{this.abortWait=reject;button.onclick=()=>{if(this.confirming)return;this.abortWait=null;resolve();};});
            button.hidden=true;this.fastBatch=false;this.el("domClose").disabled=false;this.close();
        }
        App.selectedEntry = winner; App.selectedIndex = App.entries.indexOf(winner);
    },
    choose(entries, count=1, {allowTransfer=false}={}) {
        this.checkAbort();
        const limit=Math.min(count,WILD_CARD_MAX_SELECTION,entries.length);
        const panel = this.el("dominionChoice"); panel.replaceChildren(); panel.hidden = false;
        const heading = document.createElement("h3"); heading.textContent = "WILD CARD WINS — 判断はあなたに委ねられた。";
        const hint = document.createElement("p"); hint.className = "dom-choice-hint"; hint.textContent = `SELECTED : 0 / ${limit}`;
        const list = document.createElement("div"); list.className = "dom-choice-list"; list.setAttribute("role", "group"); list.setAttribute("aria-label", "最終選定作品");
        const button = document.createElement("button"); button.type = "button"; button.className = "dom-choice-confirm"; button.textContent = "SELECT AN ENTRY"; button.disabled = true;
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
                const remaining=limit-selected.size, conversion=Math.min(remaining,RESERVE_STACK_MAX-this.reserve);
                hint.textContent = `SELECTED : ${selected.size} / ${limit}`+(selected.size&&remaining?(conversion?` — RESERVE CONVERSION +${conversion}`:" — RESERVE FULL (未使用の選定権は消滅)"):"");
                button.disabled = !selected.size;
                button.textContent = !selected.size?"SELECT AN ENTRY":!remaining?"CONFIRM ALL":conversion?`CONFIRM & STACK +${conversion}`:"CONFIRM 1 ENTRY";
            });
            return card;
        });
        panel.append(heading,hint,list,button);
        const transferButtons=[];
        let selectedMode=null;
        const transfer=allowTransfer?document.createElement("div"):null;
        if(transfer){
            transfer.className="dom-choice-transfer";
            const description=document.createElement("p");
            const projected=this.clampReserve(this.reserve+count), addition=projected-this.reserve;
            description.textContent=`別モードで決着 / RESERVE +${addition}（${projected} / ${RESERVE_STACK_MAX}）`;
            const options=document.createElement("div");options.className="dom-transfer-options";
            for(const mode of ["justice","queen"]){
                if(mode==="queen"&&!window.FEATURES?.queen)continue;
                const control=document.createElement("button");control.type="button";
                control.className=`dom-transfer-button transfer-${mode}`;
                control.dataset.transferMode=mode;
                Emblems.decorate(control,mode,`${mode.toUpperCase()} MODE`);
                options.append(control);transferButtons.push(control);
            }
            const confirmation=document.createElement("div");confirmation.className="dom-transfer-confirmation";confirmation.hidden=true;
            const message=document.createElement("p");message.setAttribute("aria-live","polite");
            const yes=document.createElement("button");yes.type="button";yes.className="dom-transfer-yes";yes.textContent="CONFIRM TRANSFER";
            const back=document.createElement("button");back.type="button";back.className="dom-transfer-back";back.textContent="BACK";
            confirmation.append(message,yes,back);transfer.append(description,options,confirmation);panel.append(transfer);
            const cancelTransfer=()=>{
                selectedMode=null;options.hidden=false;confirmation.hidden=true;button.disabled=!selected.size;
                cards.forEach(c=>c.disabled=false);
            };
            for(const control of transferButtons)control.addEventListener("click",()=>{
                selectedMode=control.dataset.transferMode;options.hidden=true;confirmation.hidden=false;button.disabled=true;
                cards.forEach(c=>c.disabled=true);
                message.textContent=`${selectedMode.toUpperCase()} MODEへ移行しますか？ 未確定の作品選択は破棄します。`;
                back.focus();
            });
            back.addEventListener("click",cancelTransfer);
            transferButtons.confirm=yes;transferButtons.back=back;
        }
        return new Promise((resolve,reject)=>{
            let settled=false;
            this.abortWait=reject;
            const finish=value=>{
                if(settled||this.confirming||this.abortRequested)return;
                settled=true;button.disabled=true;cards.forEach(c=>c.disabled=true);
                transferButtons.forEach(c=>c.disabled=true);
                if(transferButtons.confirm)transferButtons.confirm.disabled=true;
                if(transferButtons.back)transferButtons.back.disabled=true;
                panel.hidden=true;this.abortWait=null;resolve(value);
            };
            button.addEventListener("click",()=>{if(selected.size&&!selectedMode)finish([...selected]);});
            if(transferButtons.confirm)transferButtons.confirm.addEventListener("click",()=>{
                if(selectedMode)finish({transferMode:selectedMode});
            });
        });
    }
};
