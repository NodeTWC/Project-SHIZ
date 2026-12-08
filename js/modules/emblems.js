"use strict";
window.Emblems = {
    modes: {
        justice: {color:'#63dfff', type:'STANDARD', copy:'ここに運命以外の介入はない。', path:'<path d="M12 3v18M5 21h14M3 7h18M6 7l-4 8h8L6 7Zm12 0-4 8h8l-4-8Z"/>'},
        queen: {color:'#e9c675', type:'WEIGHTED', copy:'運命すらQUEENに従う。', path:'<path d="m3 6 5 5 4-7 4 7 5-5-2 12H5L3 6ZM5 21h14"/>'},
        dominion: {color:'#ff626c', type:'TOURNAMENT', copy:'頂点に立つのは、ただ一つ。', path:'<path d="M3 3l5 1 10 10-4 4L4 8 3 3Z M21 3l-5 1-4 4 M21 3l-1 5-4 4 M8 12l-2 2 4 4 2-2 M12 20l8-8 M17 17l4 4 M4 12l8 8 M7 17l-4 4"/>'}
    },
    icon(mode) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
        svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('aria-hidden','true');
        svg.setAttribute('class','mode-emblem'); svg.setAttribute('fill','none'); svg.setAttribute('stroke','currentColor'); svg.setAttribute('stroke-width','1.5'); svg.setAttribute('stroke-linecap','round'); svg.setAttribute('stroke-linejoin','round');
        svg.innerHTML = this.modes[mode].path; return svg;
    },
    decorate(el, mode, label, subtitle) {
        if (!this.modes[mode]) return;
        const text = document.createElement('span'); text.textContent = label;
        el.replaceChildren(this.icon(mode), text);
        if (subtitle) { const sub = document.createElement('small'); sub.textContent = subtitle; el.append(sub); }
    },
    init() {
        const dialog = document.getElementById('modeSelect');
        dialog.addEventListener('cancel', e => e.preventDefault());
        for (const [mode, info] of Object.entries(this.modes)) {
            const toggle = document.getElementById(mode+'Toggle');
            this.decorate(toggle, mode, mode.toUpperCase()+' MODE');
            if (mode !== 'justice' && !window.FEATURES[mode]) continue;
            const button = document.createElement('button'); button.type='button'; button.className='mode-select-card'; button.style.setProperty('--emblem-color',info.color);
            const type = document.createElement('small'); type.textContent=info.type;
            const name = document.createElement('strong'); name.textContent=mode.toUpperCase()+' MODE';
            const copy = document.createElement('span'); copy.className='mode-select-copy'; copy.textContent=info.copy;
            const action = document.createElement('span'); action.className='mode-select-action'; action.textContent='ACTIVATE';
            button.append(type,this.icon(mode),name,copy,action);
            button.addEventListener('click',()=>{ if (Queen.busy() || toggle.disabled) return; dialog.close(); toggle.click(); toggle.focus(); });
            document.getElementById('modeSelectCards').append(button);
        }
        document.getElementById('domBracketTitle').prepend(this.icon('dominion'));
    },
    open() { const dialog=document.getElementById('modeSelect'); if (!dialog.open) { dialog.showModal(); document.getElementById('modeSelectTitle').focus({preventScroll:true}); } }
};
