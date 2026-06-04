declare module "omml2mathml" {
  /**
   * Mengubah node DOM OMML (`<m:oMath>`) menjadi node MathML (`<math>`).
   * Paket CJS yang mengekspor fungsi langsung; menerima node dari @xmldom/xmldom
   * maupun DOM browser. Hasilnya punya `outerHTML` (string MathML).
   */
  const omml2mathml: (node: unknown) => { outerHTML?: string; toString(): string };
  export default omml2mathml;
}
