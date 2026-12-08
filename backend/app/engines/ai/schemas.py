from pydantic import BaseModel, Field

class LessonPlanRequest(BaseModel):
    subject: str = Field(..., description="The subject of the lesson (e.g. Science)")
    topic: str = Field(..., description="The specific topic (e.g. Photosynthesis)")
    grade_level: str = Field(..., description="The grade level (e.g. 5th Grade)")

class LessonPlanResponse(BaseModel):
    content: str = Field(..., description="The generated markdown lesson plan")

class FormatMathRequest(BaseModel):
    raw_text: str = Field(..., description="The raw text containing math")

class FormatMathResponse(BaseModel):
    formatted_latex: str = Field(..., description="The formatted LaTeX output")
