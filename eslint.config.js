import js from '@eslint/js';
import vue from 'eslint-plugin-vue';
import vueAccessibility from 'eslint-plugin-vuejs-accessibility';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['**/dist/', '**/coverage/', 'playwright-report/', 'test-results/'] },
  js.configs.recommended,
  ts.configs.strict,
  vue.configs['flat/recommended-error'],
  vueAccessibility.configs['flat/recommended'],
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      // The places that assert a value exists know more than the compiler does, and say so.
      '@typescript-eslint/no-non-null-assertion': 'off',
      'no-undef': 'off', // TypeScript checks this, and knows about types as well.
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: ts.parser } },
    rules: {
      // Prettier decides the layout.
      'vue/html-self-closing': ['error', { html: { void: 'always' } }],
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-indent': 'off',
      'vue/multi-word-component-names': ['error', { ignores: ['App'] }],
      // Labels here are linked with for/id. The rule's default wants nesting as well.
      'vuejs-accessibility/label-has-for': ['error', { required: { some: ['nesting', 'id'] } }],
      'vuejs-accessibility/form-control-has-label': 'off', // Checked in a real browser by the axe tests.
      'vuejs-accessibility/no-redundant-roles': 'off', // See OrderRow.vue for why the table states its roles.
    },
  },
);
