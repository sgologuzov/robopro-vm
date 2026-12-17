const JSZip = require('jszip');

/**
 * Expand a 3-digit CSS shorthand color to its 6-digit form.
 * E.g. "#f00" → "#ff0000". Returns the input unchanged if it is
 * not a 3-digit hex color.
 * @param {*} color The value to potentially expand.
 * @return {*} The expanded color string, or the original value.
 */
const expandShorthandColor = function (color) {
    if (typeof color !== 'string') return color;
    const match = color.match(/^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/);
    if (!match) return color;
    return `#${match[1]}${match[1]}${match[2]}${match[2]}${match[3]}${match[3]}`;
};

const COLOR_PICKER_PRIMITIVE = 9;

/**
 * Normalize shorthand colors within a single blocks map.
 * @param {object} blocks A map of block IDs to block or primitive descriptors.
 */
const normalizeBlocksColors = function (blocks) {
    if (!blocks || typeof blocks !== 'object') return;

    for (const blockId of Object.keys(blocks)) {
        const block = blocks[blockId];
        if (!block || typeof block !== 'object') continue;

        // Top-level variable/list reporters are stored as arrays
        if (Array.isArray(block)) continue;

        const inputs = block.inputs;
        if (!inputs || typeof inputs !== 'object') continue;

        for (const inputName of Object.keys(inputs)) {
            const input = inputs[inputName];
            if (!Array.isArray(input) || input.length < 2) continue;

            const inner = input[1];

            // Color primitive: [9, "#rgb"]
            if (Array.isArray(inner) && inner.length >= 2 && inner[0] === COLOR_PICKER_PRIMITIVE) {
                inner[1] = expandShorthandColor(inner[1]);
            }
        }
    }
};

/**
 * Normalize shorthand colors in a project or sprite JSON object.
 * For a full project, walks all targets → blocks.
 * For a single sprite, processes top-level blocks directly.
 * @param {object} project A parsed project or sprite JSON object.
 * @return {object} The same object, mutated in place.
 */
const normalizeProjectColors = function (project) {
    if (!project) return project;

    if (Array.isArray(project.targets)) {
        for (const target of project.targets) {
            normalizeBlocksColors(target.blocks);
        }
    }

    // Single sprite: blocks live at the top level
    if (project.blocks && typeof project.blocks === 'object' && !Array.isArray(project.blocks)) {
        normalizeBlocksColors(project.blocks);
    }

    return project;
};

/**
 * Preprocess project input to normalize shorthand CSS colors before
 * scratch-parser validation.  The Scratch SB3 JSON schema requires
 * colors to be exactly 7 characters (#rrggbb); projects authored by
 * older extension versions may have 3-digit shorthand (#rgb) that
 * fails validation.
 *
 * Handles both JSON-string input and binary (ArrayBuffer / Buffer)
 * ZIP archives.
 *
 * @param {string|ArrayBuffer|Buffer} input The raw project input.
 * @param {boolean} [isSprite=false] Whether the input is a single
 *   sprite rather than a full project.
 * @return {Promise.<string|ArrayBuffer|Buffer>} The preprocessed input.
 */
const preprocessProjectInput = function (input, isSprite) {
    if (typeof input === 'string') {
        try {
            const parsed = JSON.parse(input);
            normalizeProjectColors(parsed);
            return Promise.resolve(JSON.stringify(parsed));
        } catch (e) {
            return Promise.resolve(input);
        }
    }

    // Binary input — try to treat as ZIP and normalize the JSON inside
    return JSZip.loadAsync(input).then(zip => {
        const jsonFileName = isSprite ? 'sprite.json' : 'project.json';
        const pattern = new RegExp(`^([^/]*/)?${jsonFileName}$`);
        const jsonFile = (zip.file(pattern) || [])[0];
        if (!jsonFile) {
            return input;
        }
        return jsonFile.async('string').then(jsonString => {
            try {
                const parsed = JSON.parse(jsonString);
                normalizeProjectColors(parsed);
                zip.file(jsonFile.name, JSON.stringify(parsed));
                return zip.generateAsync({
                    type: 'arraybuffer',
                    compression: 'DEFLATE'
                });
            } catch (e) {
                return input;
            }
        });
    })
        .catch(() => input);
};

module.exports = {
    expandShorthandColor,
    normalizeProjectColors,
    preprocessProjectInput
};
