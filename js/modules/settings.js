"use strict";

/*==================================================

    PROJECT SHIZ
    A.R.C.S.

    Version 5.0.1

    settings.js

==================================================*/


function renderSettings() {
    DOM.operatorName.textContent = App.settings.operatorName;
    DOM.operatorInput.value = App.settings.operatorName;
    OperatorPortrait.render();
}

function openSettings() {
    renderSettings();
    OperatorPortrait.beginEdit();
    DOM.settingsPanel.classList.add("open");
}

function closeSettings() {
    OperatorPortrait.cancelEdit();
    DOM.settingsPanel.classList.remove("open");
}

function saveOperatorName() {
    const name = DOM.operatorInput.value.trim();

    if (OperatorPortrait.loading) return;
    const previous = App.settings;
    App.settings = {
        ...previous,
        operatorName: name || "OPERATOR",
        operatorImage: OperatorPortrait.draft
    };
    try {
        saveSettings();
    } catch (error) {
        App.settings = previous;
        OperatorPortrait.report("保存できませんでした。ブラウザの空き容量をご確認ください。", true);
        return;
    }
    renderSettings();
    closeSettings();

    Terminal.auth(`Operator updated : ${App.settings.operatorName}`);
    setSystemMessage("OPERATOR UPDATED");
    Sound.play("auth");
}
