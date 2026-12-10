"use strict";

/*==================================================

    PROJECT SHIZ
    A.R.C.S.

    Version 3.4.0 Modular Edition

    entries.js

==================================================*/


/*==================================================
    DATABASE
==================================================*/

function addEntry(titleOverride) {
    if (App.isRunning || Ingest.isActive) return;
    const title = (typeof titleOverride === "string" ? titleOverride : DOM.entryInput.value).trim();

    if (!title) {
        Terminal.warn("Empty entry rejected.");
        setSystemMessage("NO DATA");
        Sound.play("error");
        return;
    }

    App.entries.push({
        id: createId(),
        title,
        status: "READY"
    });

    saveEntries();

    if (typeof titleOverride !== "string") DOM.entryInput.value = "";

    render();

    Terminal.database(`Record registered : ${title}`);
    setSystemMessage("ENTRY ADDED");

    Sound.play("add");
}

function removeEntry(id) {
    if (App.isRunning || Ingest.isActive) {
        Terminal.warn("Cannot remove entry during operation.");
        return;
    }

    const entry = App.entries.find(item => item.id === id);

    if (!entry) return;

    App.entries = App.entries.filter(item => item.id !== id);

    if (App.selectedEntry && App.selectedEntry.id === id) {
        App.selectedEntry = null;
        App.selectedIndex = -1;

        resetResultPanel();
        resetCreatorCard();
        closeCreatorPanel();

        setAppState("READY");
        setRingMode("idle");
        setSystemMessage("SYSTEM READY");
    }

    saveEntries();
    render();

    Terminal.database(`Record removed : ${entry.title}`);
    setSystemMessage("ENTRY REMOVED");

    Sound.play("delete");
}

function clearAllEntries() {
    if (App.isRunning || Ingest.isActive) return;

    if (App.entries.length === 0) {
        Terminal.warn("Archive already empty.");
        return;
    }

    if (!confirm("登録データをすべて削除しますか？")) {
        return;
    }

    App.entries = [];

    saveEntries();
    render();
    resetSystem();

    Terminal.database("All records cleared.");

    Sound.play("clear");
}

// ENTRY CONTROL — checks remain independent of eligibility.
const CandidateList = {
    checked: new Map(), editing: false,
    dialog: () => document.getElementById("candidateListDialog"),
    el(id) { return document.getElementById(id); },
    busy() { return App.isRunning || Ingest.isActive; },
    canEdit() { return this.dialog().open && this.editing && !this.busy(); },
    canAdjustWeight() { return this.dialog().open && Queen.enabled() && !this.busy(); },
    sync() {
        const live = new Map(App.entries.map(e => [e.id, e.title]));
        for (const [id, title] of this.checked) if (live.get(id) !== title) this.checked.delete(id);
        if (this.dialog().open) this.render();
    },
    count() { this.el("candidateListCount").textContent = `CHECKED ${this.checked.size} / ${App.entries.length}`; },
    refreshWeights() {
        this.el("candidateListItems").querySelectorAll(".candidate-item").forEach(row => {
            const e = App.entries.find(e => e.id === row.dataset.id);
            if (!e || !Queen.enabled()) return;
            const p = Queen.probability(e), w = Queen.weight(e);
            row.querySelector(".candidate-prob").textContent = Probability.format(p);
            row.querySelector(".candidate-weight").textContent = `WEIGHT : ${w}`;
            const slider = row.querySelector(".candidate-slider");
            slider.value = w;
            slider.disabled = this.busy();
            slider.style.setProperty("--weight-progress", `${(w - 1) / 9 * 100}%`);
            slider.setAttribute("aria-valuetext", `WEIGHT ${w} / 10`);
            if (row.querySelector(".candidate-minus")) {
                row.querySelector(".candidate-minus").disabled = this.busy() || w <= 1;
                row.querySelector(".candidate-plus").disabled = this.busy() || w >= 10;
            }
        });
    },
    render() {
        if (this.busy()) this.editing = false;
        const edit = this.editing, queen = Queen.enabled();
        this.el("candidateEdit").textContent = `EDIT : ${edit ? "ON" : "OFF"}`;
        this.el("candidateEdit").setAttribute("aria-pressed", String(edit));
        this.el("candidateEdit").disabled = this.busy();
        this.el("candidateProtection").textContent = edit ? "EDIT MODE — UNLOCKED" : "VIEW MODE — ENTRIES PROTECTED";
        this.dialog().classList.toggle("editing", edit);
        this.el("candidateAddTools").hidden = !edit;
        this.el("candidateWeightsReset").hidden = !queen || !edit;
        const root = this.el("candidateListItems"), query = this.el("candidateSearch").value.trim().toLocaleLowerCase();
        root.replaceChildren();
        const make = (tag, cls, text) => { const el = document.createElement(tag); el.className = cls; if(text !== undefined) el.textContent = text; return el; };
        App.entries.forEach((entry,index) => {
            if (!entry.title.toLocaleLowerCase().includes(query)) return;
            const row = make("div","candidate-item"); row.dataset.id = entry.id;
            const label = make("label","candidate-label"), check = make("input", ""); check.type = "checkbox"; check.checked = this.checked.has(entry.id);
            row.classList.toggle("checked",check.checked);
            check.addEventListener("change", () => { if(check.checked) this.checked.set(entry.id,entry.title); else this.checked.delete(entry.id); row.classList.toggle("checked",check.checked); this.count(); });
            label.append(check,make("span","candidate-number",String(index+1).padStart(2,"0")),make("span","candidate-title",entry.title)); row.append(label);
            const button = (cls,text,action) => { const b=make("button",cls,text); b.type="button"; b.addEventListener("click",action); return b; };
            if(edit) { const del=button("candidate-delete","×",()=>{if(this.canEdit() && confirm(`「${entry.title}」を削除しますか？`)) removeEntry(entry.id);}); del.setAttribute("aria-label",`${entry.title} を削除`); row.append(del); }
            if(queen) {
                const controls=make("div","candidate-prob-controls"), weight=make("span","candidate-weight"), prob=make("strong","candidate-prob");
                const setWeight=value=>{if(!this.canAdjustWeight()) { this.refreshWeights(); return; } entry.weight=Math.max(1,Math.min(10,Math.round(value))); saveEntries(); renderEntryCards(); this.refreshWeights();};
                const change=delta=>setWeight(Queen.weight(entry)+delta);
                controls.append(button("candidate-minus","−",()=>change(-1)));
                controls.append(weight);
                controls.append(button("candidate-plus","+",()=>change(1)));
                controls.append(prob);
                const slider=make("input","candidate-slider"); slider.type="range"; slider.min="1"; slider.max="10"; slider.step="1"; slider.disabled=this.busy();
                slider.setAttribute("aria-label", `${entry.title} WEIGHT`);
                slider.addEventListener("input",()=>setWeight(Number(slider.value)));
                row.append(controls,slider);
            }
            root.append(row);
        });
        if(!root.children.length) root.textContent = App.entries.length ? "一致する候補がありません。" : "登録候補がありません。";
        this.count(); this.refreshWeights();
    },
    bind() {
        this.el("candidateListOpen").addEventListener("click",()=>{if(this.busy() || this.dialog().open) return; this.editing=false; this.el("candidateSearch").value=""; this.el("candidateAddInput").value=""; this.sync(); this.render(); this.dialog().showModal(); this.el("candidateListTitle").focus();});
        this.el("candidateListClose").addEventListener("click",()=>{this.editing=false; this.dialog().close();});
        this.dialog().addEventListener("close",()=>{this.editing=false;});
        this.dialog().addEventListener("cancel",()=>{this.editing=false;});
        this.el("candidateListReset").addEventListener("click",()=>{this.checked.clear(); this.render();});
        this.el("candidateEdit").addEventListener("click",()=>{if(!this.busy()){this.editing=!this.editing; this.render();}});
        this.el("candidateSearch").addEventListener("input",()=>this.render());
        const add=()=>{const input=this.el("candidateAddInput"); if(this.canEdit() && input.value.trim()){addEntry(input.value); input.value=""; input.focus();}};
        this.el("candidateAdd").addEventListener("click",add);
        this.el("candidateAddInput").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();add();}});
        this.el("candidateWeightsReset").addEventListener("click",()=>{if(this.canEdit() && Queen.enabled() && confirm("すべての重みを1に戻しますか？")){App.entries.forEach(e=>e.weight=1);saveEntries();render();Terminal.system("QUEEN WEIGHTS RESET");}});
    }
};
