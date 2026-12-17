"use strict";

// A completed, read-only bracket lives independently of the active tournament.
// The scope is an ID set, not a modification to the registered database.
window.TournamentArchive = {
    snapshot:null, status:"", groups:{}, scope:"all", ids:null,
    labels:{quarter:"QUARTERFINALISTS",semi:"SEMIFINALISTS",final:"FINALISTS"},
    el(id){return document.getElementById(id);},
    busy(){return App.isRunning || Ingest.isActive;},
    pool(){
        if(!this.ids || Dominion.active)return App.entries;
        return App.entries.filter(e=>this.ids.has(String(e.id)));
    },
    excluded(entry){return !!this.ids&&!Dominion.active&&!this.ids.has(String(entry.id));},
    capture(rounds,champion){
        const root=this.el("dominionRounds");
        if(!champion||!rounds.length||!rounds.every(r=>r.length&&r.every(m=>m.winner)))return;
        const snapshot=root.cloneNode(true);
        snapshot.id="domArchiveRounds";
        snapshot.querySelector("#domLinks").id="domArchiveLinks";
        snapshot.style.transform="none";
        snapshot.querySelectorAll(".current,.advancing,.travel").forEach(e=>e.classList.remove("current","advancing","travel"));
        const groups={};
        for(const [key,offset] of [["quarter",3],["semi",2],["final",1]]){
            const round=rounds[rounds.length-offset];
            if(round)groups[key]=new Set(round.flatMap(m=>m.pair).filter(e=>!e.wild).map(e=>String(e.id)));
        }
        this.snapshot=snapshot;this.groups=groups;
        this.scope="all";this.ids=null;
        this.setStatus("CHAMPION : "+champion.title);
    },
    setStatus(text){this.status=text;this.el("domArchiveStatus").textContent=text;},
    clearFilter(refresh=true){
        this.ids=null;this.scope="all";
        if(refresh){render();Terminal.system("DRAW SCOPE : ALL ENTRIES");}
    },
    count(scope){
        if(scope==="all")return App.entries.length;
        const ids=this.groups[scope];
        return ids?App.entries.filter(e=>ids.has(String(e.id))).length:0;
    },
    sync(){
        const busy=this.busy();
        this.el("domArchiveOpen").hidden=!this.snapshot;
        this.el("domArchiveOpen").disabled=busy;
        const active=!!this.ids&&!Dominion.active;
        this.el("domArchiveFilter").hidden=!active;
        this.el("domArchiveClear").disabled=busy;
        if(active)this.el("domArchiveFilterStatus").textContent=`DRAW SCOPE : ${this.labels[this.scope]} (${this.pool().length} / ${App.entries.length})`;
    },
    syncControls(){
        const select=this.el("domArchiveScope"), apply=this.el("domArchiveApply"), scope=select.value;
        for(const option of select.options){
            const key=option.value;
            option.textContent=`${this.labels[key]||"ALL ENTRIES"} (${this.count(key)})`;
            option.disabled=key!=="all"&&(!this.groups[key]||!this.count(key));
        }
        select.disabled=Dominion.active||this.busy();
        apply.disabled=select.disabled||(scope!=="all"&&!this.count(scope));
        this.el("domArchiveHint").textContent=Dominion.active?"JUSTICE / QUEEN MODEで抽選範囲を設定できます。":
            "登録済み候補は削除されません。WILD CARDは抽選範囲に含みません。";
    },
    fit(){
        const dialog=this.el("domArchiveDialog");
        if(!dialog.open)return;
        const root=this.el("domArchiveRounds"),viewport=this.el("domArchiveScroll");
        if(!root)return;
        const w=root.offsetWidth,h=root.offsetHeight,vw=viewport.clientWidth,vh=viewport.clientHeight;
        if(!w||!h||!vw||!vh)return;
        const scale=Math.min(vw/w,vh/h);
        root.style.transform=`translate(${(vw-w*scale)/2}px,${(vh-h*scale)/2}px) scale(${scale})`;
    },
    open(){
        const dialog=this.el("domArchiveDialog");
        if(!this.snapshot||this.busy()||dialog.open)return;
        this.el("domArchiveScroll").replaceChildren(this.snapshot.cloneNode(true));
        this.el("domArchiveScope").value=this.scope;
        this.el("domArchiveStatus").textContent=this.status;
        this.syncControls();dialog.showModal();this.fit();
        requestAnimationFrame(()=>this.fit());
    },
    close(){this.el("domArchiveDialog").close();},
    apply(scope){
        if(this.busy()||Dominion.active||!this.snapshot)return false;
        if(scope!=="all"&&(!this.groups[scope]||!this.count(scope)))return false;
        this.scope=scope;this.ids=scope==="all"?null:new Set(this.groups[scope]);
        this.close();resetSystem();render();
        Terminal.system(`DRAW SCOPE : ${this.labels[scope]||"ALL ENTRIES"} / ${this.pool().length} ENTRIES`);
        return true;
    },
    bind(){
        this.el("domArchiveOpen").onclick=()=>this.open();
        this.el("domArchiveClose").onclick=()=>this.close();
        this.el("domArchiveSave").onclick=()=>Dominion.saveChart(true);
        this.el("domArchiveScope").onchange=()=>this.syncControls();
        this.el("domArchiveApply").onclick=()=>this.apply(this.el("domArchiveScope").value);
        this.el("domArchiveClear").onclick=()=>{if(!this.busy()){resetSystem();this.clearFilter();}};
        window.addEventListener("resize",()=>this.fit());
        if(typeof ResizeObserver!=="undefined"){
            this.observer=new ResizeObserver(()=>this.fit());
            this.observer.observe(this.el("domArchiveScroll"));
        }
        this.sync();
    }
};
