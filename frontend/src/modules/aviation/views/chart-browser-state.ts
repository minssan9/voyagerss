import { ref } from 'vue'

// Module-level so the filter survives list → airport → back navigation.
export const query = ref<string | null>('')
export const stateFilter = ref('')
