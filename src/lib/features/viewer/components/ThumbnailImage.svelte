<script lang="ts">
interface Props {
  blob: Blob;
  alt?: string;
}

const { blob, alt = '' }: Props = $props();

let url = $state('');

$effect(() => {
  const objectUrl = URL.createObjectURL(blob);
  url = objectUrl;
  return () => URL.revokeObjectURL(objectUrl);
});
</script>

<img src={url} {alt} draggable="false">

<style>
img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
</style>
