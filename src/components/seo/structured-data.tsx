function jsonForHtml(data: unknown) {
  return JSON.stringify(data).replace(
    /([A-Z0-9._%+-]+)@([A-Z0-9.-]+\.[A-Z]{2,})/gi,
    "$1\\u0040$2",
  );
}

interface StructuredDataProps {
  data: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function StructuredData({ data }: StructuredDataProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: jsonForHtml(data),
      }}
    />
  );
}

interface MultipleStructuredDataProps {
  dataArray: Array<Record<string, unknown>>;
}

export function MultipleStructuredData({
  dataArray,
}: MultipleStructuredDataProps) {
  return (
    <>
      {dataArray.map((data, index) => (
        <script
          key={`structured-data-${index}`}
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonForHtml(data),
          }}
        />
      ))}
    </>
  );
}
