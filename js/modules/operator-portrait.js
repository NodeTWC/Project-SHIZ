"use strict";

// Local-only, bounded portrait data. SETTINGS changes are staged until SAVE.
const OperatorPortrait = {
    maxFileSize: 20 * 1024 * 1024,
    maxDimension: 512,
    draft: null,
    generation: 0,
    loading: false,
    editing: false,
    el(id) { return document.getElementById(id); },
    validData(value) {
        return typeof value === "string" && value.length <= 1800000 && /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(value);
    },
    stored() {
        return this.validData(App.settings.operatorImage) ? App.settings.operatorImage : null;
    },
    display(imageId, emptyId, data) {
        const image = this.el(imageId), empty = this.el(emptyId);
        if (data) {
            image.hidden = false;
            empty.hidden = true;
            if (image.getAttribute("src") !== data) image.src = data;
        } else {
            image.hidden = true;
            empty.hidden = false;
            image.removeAttribute("src");
        }
    },
    render() {
        const name = this.el("operatorHudName");
        name.textContent = App.settings.operatorName || "—";
        name.title = name.textContent;
        this.display("operatorHudImage", "operatorHudEmpty", this.stored());
    },
    report(text, error = false) {
        const status = this.el("operatorPhotoStatus");
        status.textContent = text;
        status.classList.toggle("photo-error", error);
    },
    preview() {
        this.display("operatorPhotoPreview", "operatorPhotoEmpty", this.draft);
        this.el("operatorPhotoRemove").disabled = !this.draft && !this.loading;
        this.el("saveOperatorButton").disabled = this.loading;
    },
    beginEdit() {
        this.generation++;
        this.editing = true;
        this.loading = false;
        this.draft = this.stored();
        this.el("operatorPhotoInput").value = "";
        this.preview();
        this.report("画像はブラウザ内に保存されます。");
    },
    cancelEdit() {
        this.generation++;
        this.editing = false;
        this.loading = false;
        this.draft = this.stored();
        this.el("operatorPhotoInput").value = "";
        this.preview();
    },
    async imageType(file) {
        if (!file || !file.size || file.size > this.maxFileSize)
            throw new Error("20MB以下のJPGまたはPNG画像を選択してください。");
        const a = new Uint8Array(await file.slice(0, 8).arrayBuffer());
        const png = a.length === 8 && [137,80,78,71,13,10,26,10].every((v, i) => a[i] === v);
        const jpg = a.length >= 3 && a[0] === 255 && a[1] === 216 && a[2] === 255;
        if (!png && !jpg) throw new Error("JPG・PNG以外の画像は登録できません。");
        return png ? "image/png" : "image/jpeg";
    },
    async encode(file) {
        const type = await this.imageType(file);
        // Normalize the MIME type from the verified signature, not the extension.
        const url = URL.createObjectURL(file.slice(0, file.size, type));
        try {
            const image = new Image();
            await new Promise((resolve, reject) => {
                image.onload = resolve;
                image.onerror = () => reject(new Error("画像を読み込めませんでした。"));
                image.src = url;
            });
            const w = image.naturalWidth, h = image.naturalHeight;
            if (!w || !h || w * h > 80000000) throw new Error("画像の解像度が大きすぎます。");
            // Preserve aspect ratio and PNG alpha; never enlarge small images.
            const scale = Math.min(1, this.maxDimension / Math.max(w, h));
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(w * scale));
            canvas.height = Math.max(1, Math.round(h * scale));
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("画像処理機能を利用できません。");
            ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
            const data = canvas.toDataURL(type, 0.9);
            if (!this.validData(data)) throw new Error("画像を保存できる形式に変換できませんでした。");
            return data;
        } finally { URL.revokeObjectURL(url); }
    },
    async select(file) {
        if (!file || !this.editing) return;
        const token = ++this.generation;
        this.loading = true;
        this.preview();
        this.report("画像を処理中...");
        try {
            const data = await this.encode(file);
            if (!this.editing || token !== this.generation) return;
            this.draft = data;
            this.report("画像を選択しました。SAVEで登録します。");
        } catch (error) {
            if (token === this.generation && this.editing) {
                this.report(error?.message || "画像の読み込みに失敗しました。", true);
            }
        } finally {
            if (token === this.generation && this.editing) {
                this.loading = false;
                this.el("operatorPhotoInput").value = "";
                this.preview();
            }
        }
    },
    remove() {
        if (!this.editing) return;
        this.generation++;
        this.loading = false;
        this.draft = null;
        this.el("operatorPhotoInput").value = "";
        this.preview();
        this.report("SAVEで登録画像を削除します。");
    },
    bind() {
        const input = this.el("operatorPhotoInput");
        input.addEventListener("change", () => this.select(input.files?.[0]));
        this.el("operatorPhotoRemove").addEventListener("click", () => this.remove());
        for (const [img, empty] of [["operatorHudImage","operatorHudEmpty"],["operatorPhotoPreview","operatorPhotoEmpty"]]) {
            this.el(img).addEventListener("error", () => {
                this.el(img).hidden = true;
                this.el(empty).hidden = false;
            });
        }
    }
};
