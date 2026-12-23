<template>
  <p>Debug</p>
  <p>{{ store.someState }}</p>
  <p>{{ store.counter }}</p>
  <button @click="store.increment">Increment</button>
</template>

<script setup lang="ts">
import { defineStore } from 'pinia'
import { onMounted } from 'vue';

const useStore = defineStore('store', {
  state: () => ({
    someState: 'hello pinia',
    counter: 0,
  }),
  actions: {
    increment() {
      this.counter++
    },
  },
  persist: true,
})

const store = useStore()

onMounted(() => {
  console.log(store)
})


</script>
