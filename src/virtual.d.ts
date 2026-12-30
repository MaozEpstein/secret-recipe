declare module 'virtual:recipe-shas' {
  /** Path in the repository → git blob hash of the file in this build. */
  const shas: Record<string, string>;
  export default shas;
}
