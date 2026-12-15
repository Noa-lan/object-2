<script setup>
import { computed } from 'vue'
import { useArchiveStore } from '@/stores/archive'
import ObjectFormModal from './ObjectFormModal.vue'
import CollectionFormModal from './CollectionFormModal.vue'
import ExhibitionFormModal from './ExhibitionFormModal.vue'
import MemoryFormModal from './MemoryFormModal.vue'
import AddToCollectionModal from './AddToCollectionModal.vue'
import PickObjectsModal from './PickObjectsModal.vue'
import ConfirmModal from './ConfirmModal.vue'
import ShredderModal from './ShredderModal.vue'

const store = useArchiveStore()
const map = {
  object: ObjectFormModal,
  collection: CollectionFormModal,
  exhibition: ExhibitionFormModal,
  memory: MemoryFormModal,
  'add-to-collection': AddToCollectionModal,
  'pick-objects': PickObjectsModal,
  confirm: ConfirmModal,
  shredder: ShredderModal
}
const current = computed(() => store.modal ? map[store.modal.type] : null)
const key = computed(() => store.modal ? `${store.modal.type}:${store.modal.payload?.id || store.modal.payload?.objectId || ''}` : '')
</script>

<template>
  <component :is="current" v-if="current" :key="key" />
</template>
