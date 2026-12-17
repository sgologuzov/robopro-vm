const test = require('tap').test;
const {expandShorthandColor, normalizeProjectColors} = require('../../src/util/normalize-project');

test('expandShorthandColor', t => {
    t.equal(expandShorthandColor('#f00'), '#ff0000');
    t.equal(expandShorthandColor('#0f0'), '#00ff00');
    t.equal(expandShorthandColor('#00f'), '#0000ff');
    t.equal(expandShorthandColor('#abc'), '#aabbcc');
    t.equal(expandShorthandColor('#ABC'), '#AABBCC');

    // Already 6-digit — should pass through
    t.equal(expandShorthandColor('#ff0000'), '#ff0000');
    t.equal(expandShorthandColor('#aabbcc'), '#aabbcc');

    // Non-color values — pass through
    t.equal(expandShorthandColor('hello'), 'hello');
    t.equal(expandShorthandColor(null), null);
    t.equal(expandShorthandColor(undefined), undefined);
    t.equal(expandShorthandColor(42), 42);
    t.equal(expandShorthandColor('#ff00'), '#ff00'); // 4 digits, not shorthand
    t.equal(expandShorthandColor('#ffff'), '#ffff');
    t.end();
});

test('normalizeProjectColors - full project', t => {
    const project = {
        targets: [
            {
                name: 'Stage',
                blocks: {
                    block1: {
                        opcode: 'some_block',
                        inputs: {
                            COLOR: [1, [9, '#f00']]
                        }
                    },
                    block2: {
                        opcode: 'another_block',
                        inputs: {
                            COLOR: [1, [9, '#ff0000']] // already correct
                        }
                    }
                }
            },
            {
                name: 'Sprite1',
                blocks: {
                    block3: {
                        opcode: 'yet_another',
                        inputs: {
                            COLOR: [1, [9, '#0a0']],
                            LED_INDEX: [1, 'some_var'] // non-color input, untouched
                        }
                    }
                }
            }
        ]
    };

    normalizeProjectColors(project);

    t.equal(project.targets[0].blocks.block1.inputs.COLOR[1][1], '#ff0000');
    t.equal(project.targets[0].blocks.block2.inputs.COLOR[1][1], '#ff0000');
    t.equal(project.targets[1].blocks.block3.inputs.COLOR[1][1], '#00aa00');
    t.equal(project.targets[1].blocks.block3.inputs.LED_INDEX[1], 'some_var');
    t.end();
});

test('normalizeProjectColors - single sprite', t => {
    const sprite = {
        blocks: {
            b1: {
                opcode: 'test',
                inputs: {
                    COLOR: [1, [9, '#abc']]
                }
            }
        }
    };

    normalizeProjectColors(sprite);

    t.equal(sprite.blocks.b1.inputs.COLOR[1][1], '#aabbcc');
    t.end();
});

test('normalizeProjectColors - edge cases', t => {
    // Empty / null / no targets
    t.doesNotThrow(() => normalizeProjectColors(null));
    t.doesNotThrow(() => normalizeProjectColors({}));
    t.doesNotThrow(() => normalizeProjectColors({targets: []}));

    // Variable reporter (array) should be skipped
    const project = {
        targets: [{
            blocks: {
                var1: [12, 'my_var', 'my_var_id']
            }
        }]
    };
    t.doesNotThrow(() => normalizeProjectColors(project));
    t.deepEqual(project.targets[0].blocks.var1, [12, 'my_var', 'my_var_id']);
    t.end();
});
