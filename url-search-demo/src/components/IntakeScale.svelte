<script lang="ts">
  import type { IntakeQuestion } from '../types';

  let { question, value, onSelect }: { question: IntakeQuestion; value: string; onSelect: (next: string) => void } = $props();
</script>

<fieldset class="scale-field">
  <legend>{question.label}</legend>
  {#if question.help}<p class="scale-help">{question.help}</p>{/if}
  <div class="scale-options" style={`--scale-cols: ${question.options.length}`}>
    {#each question.options as option}
      <label class:selected={value === option.value} class="scale-option">
        <input
          type="radio"
          name={question.id}
          value={option.value}
          checked={value === option.value}
          onchange={() => onSelect(option.value)}
        />
        <span class="scale-num">{option.value}</span>
        <span class="scale-label">{option.label}</span>
      </label>
    {/each}
  </div>
</fieldset>
