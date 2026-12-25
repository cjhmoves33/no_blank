const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;

/** JSDoc 을 export 한 선언과 그 멤버에만 쓰게 합니다. */
export const jsdocOnExports = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      misplaced:
        "JSDoc 은 테스트가 아닌 파일의 export 한 선언에만 씁니다. 뜻은 이름으로 드러내고, 코드로 알 수 없는 이유만 그 줄 위에 // 로 적습니다.",
    },
  },
  create(context) {
    const { sourceCode } = context;

    function describesExport(comment) {
      const statement = sourceCode.ast.body.find(
        ({ range }) => range[1] > comment.range[0],
      );
      const around = sourceCode.getNodeByRangeIndex(comment.range[0]);
      const outer = around ? [around, ...sourceCode.getAncestors(around)] : [];

      return (
        statement?.type.startsWith("Export") === true &&
        !outer.some(({ type }) => type === "BlockStatement")
      );
    }

    return {
      Program() {
        const misplaced = sourceCode
          .getAllComments()
          .filter(
            ({ type, value }) => type === "Block" && value.startsWith("*"),
          )
          .filter(
            (comment) =>
              TEST_FILE.test(context.filename) || !describesExport(comment),
          );

        for (const { loc } of misplaced) {
          context.report({ loc, messageId: "misplaced" });
        }
      },
    };
  },
};
